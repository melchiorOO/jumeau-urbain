// Décider : propositions à trois échelles de temps, et décision humaine (accepter, modifier, refuser).
import { z } from "zod";
import { base, schema } from "@/donnees/db";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { propositions } from "@/serveur/propositions";

export const GET = route(async (request) => {
  exiger(request, "mairie");
  return ok(await propositions());
});

export const POST = route(async (request) => {
  const s = exiger(request, "mairie");
  const d = await corpsValide(
    request,
    z.object({
      objetType: z.enum(["tournee", "alerte", "aggravation", "refection", "energie"]),
      objetId: z.string().min(1).max(200),
      choix: z.enum(["accepte", "modifie", "refuse"]),
      raison: z.string().max(300).nullable().default(null),
      proposition: z.unknown().optional(),
    }),
  );
  const db = await base();
  await db.insert(schema.decisions).values({ objetType: d.objetType, objetId: d.objetId, choix: d.choix, raison: d.raison, proposition: d.proposition ?? null, auteur: s.role });
  return ok({ enregistre: true });
});
