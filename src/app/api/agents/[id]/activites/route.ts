// Mairie : activités récurrentes et ponctuelles d'un agent.
import { z } from "zod";
import { schemaActivite } from "@/config/schemas-agents";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { ajouterActivite, retirerActivite } from "@/serveur/agents";

export const POST = route(async (request, { params }) => {
  exiger(request, "mairie");
  return ok(await ajouterActivite((await params).id, await corpsValide(request, schemaActivite)));
});

export const DELETE = route(async (request, { params }) => {
  exiger(request, "mairie");
  const { id } = await corpsValide(request, z.object({ id: z.string().min(1).max(80) }));
  await retirerActivite((await params).id, id);
  return ok({ retiree: true });
});
