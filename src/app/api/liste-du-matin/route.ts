// Mairie : quoi réparer d'abord, dans quel ordre, et pourquoi. Calculée à la demande, jamais enregistrée.
import { exiger, ok, route } from "@/serveur/api";
import { listeDuMatin } from "@/serveur/matin";

export const GET = route(async (request) => {
  exiger(request, "mairie");
  return ok(await listeDuMatin());
});
