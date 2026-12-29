// Mairie : contenus écartés (photos hors sujet, choquantes) et demandes relevant de la police. Accès restreint.
import { desc, inArray } from "drizzle-orm";
import { base, schema } from "@/donnees/db";
import { exiger, ok, route } from "@/serveur/api";

export const GET = route(async (request) => {
  exiger(request, "mairie");
  const db = await base();
  const l = await db.select().from(schema.signalements).where(inArray(schema.signalements.traitement, ["rejete", "police"])).orderBy(desc(schema.signalements.creeLe)).limit(100);
  return ok(
    l.map((s) => ({
      id: s.id,
      texte: s.texte,
      creeLe: s.creeLe,
      traitement: s.traitement,
      motif: (s.reponseIa as { motif_rejet?: string } | null)?.motif_rejet ?? null,
      photo: s.photoId ? `/api/photos/${s.photoId}` : null,
    })),
  );
});
