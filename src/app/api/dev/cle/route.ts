// /dev : lire (masqué) et enregistrer la clé et le modèle de l'IA, dans .env, côté serveur.
import { z } from "zod";
import { corpsValide, limiter, ok, route } from "@/serveur/api";
import { exigerLocal } from "@/serveur/dev";
import { ecrireEnv, masquer } from "@/serveur/fichier-env";
import { modeIa } from "@/serveur/etat-ia";

export const GET = route(async (request) => {
  exigerLocal(request);
  return ok({
    mode: modeIa(),
    gemini: { cle: masquer(process.env.GEMINI_API_KEY), modele: process.env.GEMINI_MODELE || null },
    mistral: { cle: masquer(process.env.MISTRAL_API_KEY), modele: process.env.MISTRAL_MODELE || null },
  });
});

const schemaCle = z.object({
  fournisseur: z.enum(["gemini", "mistral", "simulation"]),
  cle: z.string().trim().regex(/^[A-Za-z0-9_\-.]{10,200}$/, "Clé invalide : collez-la sans espace ni guillemet.").optional(),
  modele: z.string().trim().regex(/^[a-z0-9][a-z0-9.\-_]{1,60}$/i, "Nom de modèle invalide.").optional(),
});

export const POST = route(async (request) => {
  exigerLocal(request);
  limiter("dev-cle", 20, 60_000);
  const c = await corpsValide(request, schemaCle);
  const valeurs: Record<string, string> = { IA_FOURNISSEUR: c.fournisseur };
  if (c.fournisseur !== "simulation") {
    const prefixe = c.fournisseur === "gemini" ? "GEMINI" : "MISTRAL";
    if (c.cle) valeurs[`${prefixe}_API_KEY`] = c.cle;
    if (c.modele) valeurs[`${prefixe}_MODELE`] = c.modele;
  }
  await ecrireEnv(valeurs);
  return ok({ mode: modeIa() });
});
