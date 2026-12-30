// Mairie : charger ou retirer les données de démonstration (origine « synthetique »).
import { z } from "zod";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { rejouerDemo } from "@/serveur/demo";

export const POST = route(async (request) => {
  exiger(request, "mairie");
  const { action, aussiTerrain } = await corpsValide(request, z.object({ action: z.enum(["charger", "reinitialiser"]), aussiTerrain: z.boolean().default(false) }));
  return ok(await rejouerDemo(action, aussiTerrain));
});
