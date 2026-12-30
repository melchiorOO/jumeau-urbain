// Agents et mairie : liste des incidents de la ville active, avec score recalculé et fraîcheur.
import { exiger, ok, route } from "@/serveur/api";
import { listeIncidents } from "@/serveur/liste-incidents";

export const GET = route(async (request) => {
  exiger(request, "agent");
  return ok(await listeIncidents(new URL(request.url).searchParams.get("version")));
});
