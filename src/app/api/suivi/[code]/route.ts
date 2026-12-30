// Habitant : page de suivi. Étapes et messages seulement : ni gravité, ni score, ni données d'autres personnes.
import { z } from "zod";
import { corpsValide, ok, route, limiter, ipDe } from "@/serveur/api";
import { enregistrerContact, lireSuivi } from "@/serveur/suivi";

export const GET = route(async (request, { params }) => {
  limiter(`suivi:${ipDe(request)}`, 120, 60_000);
  const { code } = await params;
  return ok(await lireSuivi(code));
});

/** Suivi facultatif : l'habitant laisse un e-mail ou un téléphone. */
export const POST = route(async (request, { params }) => {
  limiter(`suivi-contact:${ipDe(request)}`, 10, 10 * 60_000);
  const { code } = await params;
  const { contact } = await corpsValide(request, z.object({ contact: z.string().trim().min(3).max(120) }));
  await enregistrerContact(code, contact);
  return ok({ enregistre: true });
});
