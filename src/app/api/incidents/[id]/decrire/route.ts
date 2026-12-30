// L'agent décrit le vrai problème (écrit ou dicté) : la fiche est corrigée.
import { z } from "zod";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { decrireProbleme } from "@/serveur/description-terrain";

export const POST = route(async (request, { params }) => {
  const s = exiger(request, "agent");
  const { texte } = await corpsValide(request, z.object({ texte: z.string().trim().min(3).max(500) }));
  return ok(await decrireProbleme((await params).id, texte, s.role === "mairie" ? "mairie" : "agent"));
});
