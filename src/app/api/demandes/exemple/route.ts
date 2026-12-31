// Mairie : un tableau d'exemple, inventé, pour essayer l'import.
import { exiger, ok, route } from "@/serveur/api";
import { exempleDeLaVille } from "@/serveur/demandes";

export const GET = route(async (request) => {
  exiger(request, "mairie");
  return ok({ csv: await exempleDeLaVille() });
});
