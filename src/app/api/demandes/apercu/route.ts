// Mairie : ce que le site a compris des demandes, et le rejeu. N'enregistre rien.
import { schemaDemandes } from "@/config/schemas-demandes";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { apercuDemandes } from "@/serveur/demandes";

export const POST = route(async (request) => {
  exiger(request, "mairie");
  const { demandes } = await corpsValide(request, schemaDemandes);
  return ok(await apercuDemandes(demandes));
});
