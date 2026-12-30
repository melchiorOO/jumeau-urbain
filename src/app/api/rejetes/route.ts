// Mairie : contenus écartés (photos hors sujet, choquantes) et demandes relevant de la police. Accès restreint.
import { exiger, ok, route } from "@/serveur/api";
import { contenusEcartes } from "@/serveur/rejetes";

export const GET = route(async (request) => {
  exiger(request, "mairie");
  return ok(await contenusEcartes());
});
