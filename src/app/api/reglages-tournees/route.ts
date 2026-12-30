// Mairie : point de départ et règles de distribution des tournées.
import { schemaReglagesTournees } from "@/config/schemas-agents";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { ecrireReglagesTournees, lireReglagesTournees } from "@/serveur/reglages-tournees";

export const GET = route(async (request) => {
  exiger(request, "mairie");
  return ok(await lireReglagesTournees());
});

export const PATCH = route(async (request) => {
  exiger(request, "mairie");
  return ok(await ecrireReglagesTournees(await corpsValide(request, schemaReglagesTournees)));
});
