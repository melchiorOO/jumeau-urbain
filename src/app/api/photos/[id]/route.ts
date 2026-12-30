// Photos visibles par les agents et la mairie. Les photos écartées (hors sujet, choquantes) : mairie seulement.
import { exiger, erreur, route } from "@/serveur/api";
import { lirePhoto } from "@/serveur/photos";

export const GET = route(async (request, { params }) => {
  const s = exiger(request, "agent");
  const { id } = await params;
  const p = await lirePhoto(id);
  if (!p) return erreur(404, "Photo introuvable.");
  if (p.restreinte && s.role !== "mairie") return erreur(403, "Photo à accès restreint.");
  return new Response(Buffer.from(p.donnees, "base64"), { headers: { "Content-Type": p.mime, "Cache-Control": p.restreinte ? "private, no-store" : "private, max-age=86400, immutable" } });
});
