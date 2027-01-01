// Habitant : « C'est bien ça ? » Oui, ou correction du type.
import { z } from "zod";
import { corpsValide, erreur, ipDe, limiter, ok, route } from "@/serveur/api";
import { confirmerType } from "@/serveur/incidents";
import { codesCategories } from "@/domaine/categories";

export const PATCH = route(async (request, { params }) => {
  const { id } = await params;
  limiter(`type:${ipDe(request)}`, 30, 10 * 60_000);
  limiter(`type-signalement:${id}`, 5, 10 * 60_000);
  const e = await corpsValide(request, z.object({ navigateurId: z.string().min(8).max(64), categorie: z.enum(codesCategories) }));
  const r = await confirmerType(id, e.navigateurId, e.categorie);
  if (!r.ok) return erreur(409, r.message);
  return ok({ transmisA: r.transmisA });
});
