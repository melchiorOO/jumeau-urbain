// Mairie : une tournée par agent disponible, pour tous les agents ou seulement certains.
import { z } from "zod";
import { schemaDate } from "@/config/schemas-agents";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { distribuer } from "@/serveur/distribution";

export const POST = route(async (request) => {
  exiger(request, "mairie");
  return ok(await distribuer(await corpsValide(request, z.object({ jour: schemaDate, agentIds: z.array(z.string().max(80)).max(200).nullable().default(null) }))));
});
