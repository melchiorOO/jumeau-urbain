import { exiger, ok, route } from "@/serveur/api";
import { actionsRecentes } from "@/serveur/actions";
import { slugVilleActive } from "@/serveur/ville";

export const GET = route(async (request) => {
  exiger(request, "mairie");
  return ok(await actionsRecentes(await slugVilleActive()));
});
