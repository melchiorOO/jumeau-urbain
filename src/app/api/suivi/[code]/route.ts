// Habitant : page de suivi. Étapes et messages seulement : ni gravité, ni score, ni données d'autres personnes.
import { eq, asc } from "drizzle-orm";
import { base, schema } from "@/donnees/db";
import { z } from "zod";
import { corpsValide, erreur, ok, route, limiter, ipDe } from "@/serveur/api";
import { vueSuivi } from "@/serveur/vues";
import type { Statut } from "@/domaine/statuts";

export const GET = route(async (request, { params }) => {
  limiter(`suivi:${ipDe(request)}`, 120, 60_000);
  const { code } = await params;
  if (!/^[A-Z0-9]{8}$/.test(code)) return erreur(404, "Code de suivi inconnu.");
  const db = await base();
  const suivi = (await db.select().from(schema.suivis).where(eq(schema.suivis.code, code)))[0];
  if (!suivi) return erreur(404, "Code de suivi inconnu.");
  const sig = (await db.select().from(schema.signalements).where(eq(schema.signalements.id, suivi.signalementId)))[0];
  const inc = suivi.incidentId ? (await db.select({ statut: schema.incidents.statut, categorie: schema.incidents.categorie }).from(schema.incidents).where(eq(schema.incidents.id, suivi.incidentId)))[0] : null;
  const notifs = await db.select({ date: schema.notifications.date, texte: schema.notifications.texte }).from(schema.notifications).where(eq(schema.notifications.suiviCode, code)).orderBy(asc(schema.notifications.date));
  return ok({
    ...vueSuivi((inc?.statut as Statut) ?? null, sig?.categorieConfirmee ?? sig?.categorieIa ?? null, notifs),
    envoyeLe: sig?.creeLe ?? suivi.creeLe,
    suiviParContact: !!suivi.contact,
  });
});

/** Suivi facultatif : l'habitant laisse un e-mail ou un téléphone. Jamais exporté, jamais affiché ailleurs. */
export const POST = route(async (request, { params }) => {
  limiter(`suivi-contact:${ipDe(request)}`, 10, 10 * 60_000);
  const { code } = await params;
  const { contact } = await corpsValide(request, z.object({ contact: z.string().trim().min(3).max(120) }));
  const db = await base();
  const r = await db.update(schema.suivis).set({ contact }).where(eq(schema.suivis.code, code)).returning({ code: schema.suivis.code });
  if (r.length === 0) return erreur(404, "Code de suivi inconnu.");
  return ok({ enregistre: true });
});
