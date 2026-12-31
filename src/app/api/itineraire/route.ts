// Agent sorti du tracé : nouveau chemin depuis sa position, vers les arrêts qui restent.
import { z } from "zod";
import { corpsValide, exiger, limiter, ok, route } from "@/serveur/api";
import { recalculer } from "@/serveur/itineraires";
import { tourneeAutorisee } from "@/serveur/tournees";

export const POST = route(async (request) => {
  const s = exiger(request, "agent");
  const d = await corpsValide(
    request,
    z.object({
      tourneeId: z.string().uuid(),
      position: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
      restants: z.array(z.string().uuid()).max(80),
      cap: z.number().min(0).max(360).optional(), // sens de marche, si le véhicule roule
    }),
  );
  await tourneeAutorisee(s, d.tourneeId);
  limiter(`itineraire:${d.tourneeId}`, 60, 600_000);
  return ok(await recalculer(d.tourneeId, d.position, d.restants, d.cap));
});
