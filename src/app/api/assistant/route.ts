// Assistant de discussion, réservé à la mairie. Réponses calculées par des règles, sur les données de la plateforme.
import { z } from "zod";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { repondreAssistant } from "@/serveur/assistant";

export const POST = route(async (request) => {
  exiger(request, "mairie");
  const { question } = await corpsValide(request, z.object({ question: z.string().trim().min(1).max(300) }));
  return ok(await repondreAssistant(question));
});
