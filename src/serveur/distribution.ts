// Distribution des tournées : qui est disponible d'après les emplois du temps, puis une tournée par agent.
// Priorité d'abord, puis optimisation des trajets (domaine/optimisation.ts) ; la mairie relit et valide.
import { and, eq, inArray } from "drizzle-orm";
import { base, enTransaction, schema } from "../donnees/db";
import { repartir } from "../domaine/distribution";
import { enHeure, enMinutes, premierCreneau, raisonIndisponible } from "../domaine/emploi-du-temps";
import { matriceDistances } from "../domaine/graphe";
import { optimiserPartage } from "../domaine/optimisation";
import { construireTournee, dureeArret, type EntreeTournee } from "../domaine/tournee";
import { grapheAJour } from "./itineraires";
import { listeAgents } from "./agents";
import { ErreurApi } from "./erreurs";
import { nouvelId } from "./incidents";
import { lireReglagesTournees } from "./reglages-tournees";
import { candidats, incidentsReserves } from "./tournees";
import { ville } from "./ville";

/** En dessous, un créneau est trop court pour partir en tournée. */
const CRENEAU_MIN = 60;

export async function distribuer(d: { jour: string; agentIds: string[] | null }) {
  const [v, r, tous, db] = await Promise.all([ville(), lireReglagesTournees(), listeAgents(), base()]);
  const choisis = d.agentIds ? tous.filter((a) => d.agentIds!.includes(a.id)) : tous;
  if (!choisis.length) throw new ErreurApi(400, "Choisissez au moins un agent.");

  const plage = { debut: r.heureDebut, fin: "23:59" };
  const etats = choisis.map((a) => ({ a, creneau: premierCreneau(a, d.jour, plage, CRENEAU_MIN) }));
  const disponibles = etats.filter((x) => x.creneau);
  const indisponibles = etats.filter((x) => !x.creneau).map(({ a }) => ({ nom: a.nom, raison: raisonIndisponible(a, d.jour) }));

  const reserves = await incidentsReserves();
  const libres = (await candidats(null)).filter((c) => c.gravite < 5 && !reserves.has(c.id));
  const { parts, restants } = repartir(libres, disponibles.map((x) => x.a), r.mode, r.arretsMax);

  const graphe = await grapheAJour(v);
  const duree = (c: { debut: string; fin: string }) => Math.min(r.dureeMin, enMinutes(c.fin) - enMinutes(c.debut));

  // Les incidents retenus sont fixés par la priorité ; l'optimisation change seulement qui y va.
  const retenus = [...parts.values()].flat().sort((a, b) => (a.id < b.id ? -1 : 1));
  const indice = new Map(retenus.map((c, i) => [c.id, i + 1])); // 0 = dépôt
  const optimisees = optimiserPartage(
    disponibles.map(({ a }) => parts.get(a.id)!.map((c) => indice.get(c.id)!)),
    disponibles.map(({ a, creneau }) => ({ id: a.id, services: a.services, dureeMin: duree(creneau!) })),
    ["", ...retenus.map((c) => c.categorie)],
    r.mode,
    matriceDistances([r.depot.position, ...retenus.map((c) => c.position)], graphe),
    [0, ...retenus.map(dureeArret)],
    [false, ...retenus.map((c) => c.gravite === 4)],
  );
  disponibles.forEach(({ a }, i) => parts.set(a.id, optimisees[i].map((k) => retenus[k - 1])));

  let distribues = 0;
  const nouvelles: (typeof schema.tournees.$inferInsert)[] = [];
  for (const { a, creneau } of disponibles) {
    const part = parts.get(a.id)!;
    if (!part.length) continue;
    const entree: EntreeTournee = {
      depot: r.depot.position,
      heureDebut: creneau!.debut,
      dureeDisponibleMin: duree(creneau!),
      candidats: part,
      arretsMax: r.arretsMax,
      sansLimiteDetour: true,
    };
    const resultat = construireTournee(entree, graphe);
    if (!resultat.arrets.length) continue;
    distribues += resultat.arrets.length;
    nouvelles.push({ id: nouvelId(), ville: v.slug, equipe: a.nom, statut: "proposee", entree: { ...entree, fin: enHeure(enMinutes(creneau!.debut) + resultat.dureeTotaleMin) }, proposition: resultat, actuelle: resultat, agentId: a.id, jour: d.jour });
  }
  // Une nouvelle proposition remplace celles du même jour qui attendaient encore une validation. Tout ou rien :
  // si le calcul échoue, l'ancienne distribution reste en place.
  await enTransaction(db, async (tx) => {
    await tx.update(schema.tournees).set({ statut: "remplacee" }).where(and(eq(schema.tournees.statut, "proposee"), eq(schema.tournees.jour, d.jour), inArray(schema.tournees.agentId, choisis.map((a) => a.id))));
    if (nouvelles.length) await tx.insert(schema.tournees).values(nouvelles);
  });
  return { nbTournees: nouvelles.length, distribues, nonDistribues: libres.length - distribues, horsMetier: r.mode === "metier" ? restants.length : 0, disponibles: disponibles.map((x) => x.a.nom), indisponibles };
}
