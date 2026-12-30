// Une tournée : modifier l'ordre (recalcul), valider, refuser, cocher une tâche, terminer. Chaque geste humain est gardé.
import { z } from "zod";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { ErreurApi } from "@/serveur/erreurs";
import { lireTournee, modifier, refuser, terminer, valider, validerTache, vueTournee } from "@/serveur/tournees";
import type { Session } from "@/serveur/session";

/** Un agent n'agit que sur sa propre tournée ; la mairie, sur toutes. */
async function tourneeAutorisee(s: Session, id: string) {
  const t = await lireTournee(id);
  if (s.role === "agent" && t.agentId !== s.agentId) throw new ErreurApi(403, "Cette tournée n'est pas la vôtre.");
  return t;
}

export const GET = route(async (request, { params }) => {
  const s = exiger(request, "agent");
  return ok(vueTournee(await tourneeAutorisee(s, (await params).id)));
});

const schemaAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("ordre"), ordreIds: z.array(z.string().uuid()).max(80) }),
  z.object({ action: z.literal("valider"), raison: z.string().max(300).nullable().default(null) }),
  z.object({ action: z.literal("refuser"), raison: z.string().max(300).nullable().default(null) }),
  z.object({ action: z.literal("tache"), incidentId: z.string().uuid(), faite: z.boolean() }),
  z.object({ action: z.literal("terminer") }),
]);

export const PATCH = route(async (request, { params }) => {
  const s = exiger(request, "agent");
  const { id } = await params;
  await tourneeAutorisee(s, id);
  const a = await corpsValide(request, schemaAction);
  if (a.action === "ordre") return ok({ actuelle: await modifier(id, a.ordreIds, s.role) });
  if (a.action === "valider") return ok(await valider(id, s.role, a.raison));
  if (a.action === "tache") return ok(await validerTache(id, a.incidentId, a.faite, s.role));
  if (a.action === "terminer") return ok(await terminer(id, s.role));
  await refuser(id, s.role, a.raison);
  return ok({ refusee: true });
});
