// Trajets GPS des agents : ils corrigent les vitesses par type de voie. Aucune position n'est gardée.
import { z } from "zod";
import { corpsValide, exiger, ipDe, limiter, ok, route } from "@/serveur/api";
import { apprendre, etatApprentissage } from "@/serveur/itineraires";

export const GET = route(async (request) => {
  exiger(request, "mairie");
  return ok(await etatApprentissage());
});

export const POST = route(async (request) => {
  exiger(request, "agent");
  const d = await corpsValide(
    request,
    z.object({ points: z.array(z.object({ p: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]), t: z.number().min(0) })).min(2).max(200) }),
  );
  limiter(`trajets:${ipDe(request)}`, 600, 3_600_000);
  return ok(await apprendre(d.points));
});
