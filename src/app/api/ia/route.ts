// Mairie : mode de l'IA et fiabilité mesurée sur les signalements de terrain.
import { exiger, ok, route } from "@/serveur/api";
import { etatIa } from "@/serveur/etat-ia";
import { slugVilleActive } from "@/serveur/ville";

export const GET = route(async (request) => {
  exiger(request, "mairie");
  return ok(await etatIa(await slugVilleActive()));
});
