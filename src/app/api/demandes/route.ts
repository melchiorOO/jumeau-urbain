// Mairie : ajoute aux incidents les demandes qu'elle a déjà reçues.
import { schemaDemandes } from "@/config/schemas-demandes";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { importerDemandes } from "@/serveur/demandes";

export const POST = route(async (request) => {
  exiger(request, "mairie");
  const { demandes, exemple } = await corpsValide(request, schemaDemandes);
  return ok(await importerDemandes(demandes, exemple));
});
