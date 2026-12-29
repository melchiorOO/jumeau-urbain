// Agent : photo de réparation.
import { z } from "zod";
import { corpsValide, exiger, ok, route, limiter } from "@/serveur/api";
import { enregistrerPhoto } from "@/serveur/photos";

export const POST = route(async (request) => {
  const s = exiger(request, "agent");
  limiter(`photo:${s.id}`, 60, 10 * 60_000);
  const { photo } = await corpsValide(request, z.object({ photo: z.string().max(700_000) }));
  return ok({ id: await enregistrerPhoto(photo) });
});
