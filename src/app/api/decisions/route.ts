// Décider : propositions à trois échelles de temps, et décision humaine (accepter, modifier, refuser).
import { z } from "zod";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { enregistrerDecision, propositions } from "@/serveur/propositions";

const schemaDecision = z.object({
  objetType: z.enum(["tournee", "alerte", "aggravation", "refection", "energie"]),
  objetId: z.string().min(1).max(200),
  choix: z.enum(["accepte", "modifie", "refuse"]),
  raison: z.string().max(300).nullable().default(null),
  proposition: z.unknown().optional(),
});

export const GET = route(async (request) => {
  exiger(request, "mairie");
  return ok(await propositions());
});

export const POST = route(async (request) => {
  const s = exiger(request, "mairie");
  await enregistrerDecision(await corpsValide(request, schemaDecision), s.role);
  return ok({ enregistre: true });
});
