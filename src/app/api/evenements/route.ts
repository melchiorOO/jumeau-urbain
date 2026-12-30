// Journal complet des événements de la ville active, pour le curseur de temps.
import { exiger, ok, route } from "@/serveur/api";
import { evenementsVille } from "@/serveur/incidents";
import { slugVilleActive } from "@/serveur/ville";

export const GET = route(async (request) => {
  exiger(request, "agent");
  return ok(await evenementsVille(await slugVilleActive()));
});
