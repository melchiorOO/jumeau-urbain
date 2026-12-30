// Suivi de l'habitant par son code : étapes et messages seulement, jamais la gravité ni le score.
import { asc, eq } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import type { Statut } from "../domaine/statuts";
import { ErreurApi } from "./erreurs";
import { vueSuivi } from "./vues";

const FORMAT_CODE = /^[A-Z0-9]{8}$/;
const inconnu = () => new ErreurApi(404, "Code de suivi inconnu.");

export async function lireSuivi(code: string) {
  if (!FORMAT_CODE.test(code)) throw inconnu();
  const db = await base();
  const suivi = (await db.select().from(schema.suivis).where(eq(schema.suivis.code, code)))[0];
  if (!suivi) throw inconnu();
  const sig = (await db.select().from(schema.signalements).where(eq(schema.signalements.id, suivi.signalementId)))[0];
  const inc = suivi.incidentId
    ? (await db.select({ statut: schema.incidents.statut }).from(schema.incidents).where(eq(schema.incidents.id, suivi.incidentId)))[0]
    : null;
  const notifs = await db.select({ date: schema.notifications.date, texte: schema.notifications.texte }).from(schema.notifications).where(eq(schema.notifications.suiviCode, code)).orderBy(asc(schema.notifications.date));
  return {
    ...vueSuivi((inc?.statut as Statut) ?? null, sig?.categorieConfirmee ?? sig?.categorieIa ?? null, notifs),
    envoyeLe: sig?.creeLe ?? suivi.creeLe,
    suiviParContact: !!suivi.contact,
  };
}

/** Contact facultatif (e-mail ou téléphone) : jamais exporté, jamais affiché ailleurs. */
export async function enregistrerContact(code: string, contact: string) {
  const db = await base();
  const r = await db.update(schema.suivis).set({ contact }).where(eq(schema.suivis.code, code)).returning({ code: schema.suivis.code });
  if (r.length === 0) throw inconnu();
}
