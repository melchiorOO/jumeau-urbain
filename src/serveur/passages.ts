// Réponse d'un agent à « Toujours là ? ». Le serveur refait les contrôles (distance, vitesse, 24 h).
import { asc, desc, eq } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { distanceM, type Position } from "../domaine/geo";
import { effetPassage, peutDemander, type ReponsePassage } from "../domaine/passages";
import { transitionAutorisee, type Statut } from "../domaine/statuts";
import { ErreurApi } from "./erreurs";
import { changerStatut, journaliser } from "./incidents";

export async function enregistrerPassage(e: { incidentId: string; reponse: ReponsePassage; position: Position; vitesseKmh: number | null; sessionAgent: string; conduite?: boolean }, maintenant = new Date()) {
  const db = await base();
  const inc = (await db.select().from(schema.incidents).where(eq(schema.incidents.id, e.incidentId)))[0];
  if (!inc) throw new ErreurApi(404, "Incident introuvable.");
  if (inc.statut === "resolu" || inc.statut === "rejete") throw new ErreurApi(409, "Cet incident est déjà clos.");
  const precedents = await db.select().from(schema.passages).where(eq(schema.passages.incidentId, inc.id)).orderBy(asc(schema.passages.date));
  const dernier = (await db.select({ date: schema.passages.date }).from(schema.passages).where(eq(schema.passages.incidentId, inc.id)).orderBy(desc(schema.passages.date)).limit(1))[0];
  const controle = peutDemander({ distanceM: distanceM(e.position, [inc.lon, inc.lat]), vitesseKmh: e.vitesseKmh, derniereQuestion: dernier?.date ?? null, maintenant, conduite: e.conduite });
  if (!controle.ok) throw new ErreurApi(409, `Question non posée : ${controle.raison}.`);

  await db.insert(schema.passages).values({ incidentId: inc.id, reponse: e.reponse, sessionAgent: e.sessionAgent, date: maintenant.toISOString() });
  const effet = effetPassage(precedents.map((p) => p.reponse as ReponsePassage), e.reponse);
  const statut = inc.statut as Statut;
  if (effet === "confirme") {
    const maj = { derniereConfirmation: maintenant.toISOString(), majLe: maintenant.toISOString(), ...(statut === "peut_etre_repare" ? { statut: "nouveau" } : {}) };
    await db.update(schema.incidents).set(maj).where(eq(schema.incidents.id, inc.id));
    await journaliser(db, { ...inc, ...maj }, "passage_oui", "agent");
  } else if (effet === "aucun") {
    await journaliser(db, inc, "passage_pas_vu", "agent");
  } else {
    await journaliser(db, inc, "passage_non", "agent");
    const vers: Statut = effet === "resolu" ? "resolu" : "peut_etre_repare";
    if (vers !== statut && transitionAutorisee(statut, vers)) await changerStatut(inc.id, vers, "agent", { raison: effet === "resolu" ? "Deux passages sans voir le problème" : "Un passage sans voir le problème" });
  }
  return { effet };
}
