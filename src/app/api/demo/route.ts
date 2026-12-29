// Mairie : charger ou retirer les données de démonstration (origine « synthetique »).
import { z } from "zod";
import { base } from "@/donnees/db";
import { chargerDemo, viderDemo, nombreIncidents } from "@/donnees/demo";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { ville } from "@/serveur/ville";

export const POST = route(async (request) => {
  exiger(request, "mairie");
  const { action, aussiTerrain } = await corpsValide(request, z.object({ action: z.enum(["charger", "reinitialiser"]), aussiTerrain: z.boolean().default(false) }));
  const db = await base();
  const retires = await viderDemo(db, aussiTerrain);
  if (action === "charger") await chargerDemo(db, await ville());
  return ok({ action, retires, incidents: await nombreIncidents(db) });
});
