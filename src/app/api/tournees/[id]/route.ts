// Une tournée : modifier l'ordre (recalcul), valider, refuser. Chaque geste humain est gardé.
import { z } from "zod";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { lireTournee, modifier, refuser, valider } from "@/serveur/tournees";

export const GET = route(async (request, { params }) => {
  exiger(request, "agent");
  const t = await lireTournee((await params).id);
  return ok({ id: t.id, equipe: t.equipe, statut: t.statut, creeLe: t.creeLe, actuelle: t.actuelle, proposition: t.proposition, depot: (t.entree as { depot: [number, number] }).depot });
});

const schemaAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("ordre"), ordreIds: z.array(z.string().uuid()).max(80) }),
  z.object({ action: z.literal("valider"), raison: z.string().max(300).nullable().default(null) }),
  z.object({ action: z.literal("refuser"), raison: z.string().max(300).nullable().default(null) }),
]);

export const PATCH = route(async (request, { params }) => {
  const s = exiger(request, "agent");
  const { id } = await params;
  const a = await corpsValide(request, schemaAction);
  if (a.action === "ordre") return ok({ actuelle: await modifier(id, a.ordreIds, s.role) });
  if (a.action === "valider") return ok(await valider(id, s.role, a.raison));
  await refuser(id, s.role, a.raison);
  return ok({ refusee: true });
});
