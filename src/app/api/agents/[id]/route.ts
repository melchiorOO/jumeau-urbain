// Mairie : nom et horaires de travail d'un agent.
import { schemaAgent } from "@/config/schemas-agents";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { modifierAgent } from "@/serveur/agents";

export const PATCH = route(async (request, { params }) => {
  exiger(request, "mairie");
  const modifie = await modifierAgent((await params).id, await corpsValide(request, schemaAgent));
  return ok({ modifie });
});
