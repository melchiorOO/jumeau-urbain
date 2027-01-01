// Mairie : ses coûts à elle, pour comparer réparer et refaire.
import { z } from "zod";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { ecrireCouts } from "@/serveur/propositions";

const euros = z.number().positive().max(10_000_000).nullable();

export const PUT = route(async (request) => {
  exiger(request, "mairie");
  return ok(await ecrireCouts(await corpsValide(request, z.object({ rebouchageEuros: euros, refectionTronconEuros: euros }))));
});
