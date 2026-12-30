// Distribution des tournées : qui est disponible d'après les emplois du temps, puis une tournée par agent.
// Le calcul est fait par des règles (aucune IA branchée) ; la mairie relit et valide.
import { and, eq, inArray } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { repartir } from "../domaine/distribution";
import { enHeure, enMinutes, premierCreneau, raisonIndisponible } from "../domaine/emploi-du-temps";
import { construireTournee, type EntreeTournee } from "../domaine/tournee";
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

  // Une nouvelle proposition remplace celles du même jour qui attendaient encore une validation.
  await db.update(schema.tournees).set({ statut: "remplacee" }).where(and(eq(schema.tournees.statut, "proposee"), eq(schema.tournees.jour, d.jour), inArray(schema.tournees.agentId, choisis.map((a) => a.id))));

  const reserves = await incidentsReserves();
  const libres = (await candidats(null)).filter((c) => c.gravite < 5 && !reserves.has(c.id));
  const { parts, restants } = repartir(libres, disponibles.map((x) => x.a), r.mode, r.arretsMax);

  let distribues = 0;
  let nbTournees = 0;
  for (const { a, creneau } of disponibles) {
    const part = parts.get(a.id)!;
    if (!part.length) continue;
    const entree: EntreeTournee = {
      depot: r.depot.position,
      heureDebut: creneau!.debut,
      dureeDisponibleMin: Math.min(r.dureeMin, enMinutes(creneau!.fin) - enMinutes(creneau!.debut)),
      candidats: part,
      arretsMax: r.arretsMax,
      sansLimiteDetour: true,
    };
    const resultat = construireTournee(entree, v.graphe);
    if (!resultat.arrets.length) continue;
    distribues += resultat.arrets.length;
    nbTournees++;
    await db.insert(schema.tournees).values({ id: nouvelId(), ville: v.slug, equipe: a.nom, statut: "proposee", entree: { ...entree, fin: enHeure(enMinutes(creneau!.debut) + resultat.dureeTotaleMin) }, proposition: resultat, actuelle: resultat, agentId: a.id, jour: d.jour });
  }
  return { nbTournees, distribues, nonDistribues: libres.length - distribues, horsMetier: r.mode === "metier" ? restants.length : 0, disponibles: disponibles.map((x) => x.a.nom), indisponibles };
}
