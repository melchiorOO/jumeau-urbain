// Agent : réponse à « Toujours là ? » (oui, non, pas vu).
import { z } from "zod";
import { corpsValide, exiger, limiter, ok, route } from "@/serveur/api";
import { enregistrerPassage } from "@/serveur/passages";

export const POST = route(async (request) => {
  const s = exiger(request, "agent");
  const d = await corpsValide(
    request,
    z.object({
      incidentId: z.string().uuid(),
      reponse: z.enum(["oui", "non", "pas_vu"]),
      position: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
      vitesseKmh: z.number().min(0).max(400).nullable(),
      conduite: z.boolean().optional(),
    }),
  );
  limiter(`passage:${s.id}`, 120, 3_600_000);
  return ok(await enregistrerPassage({ ...d, sessionAgent: s.id }));
});
