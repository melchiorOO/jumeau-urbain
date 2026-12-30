// Contenus écartés (photos hors sujet ou choquantes) et demandes relevant de la police.
// Réservé à la mairie ; les 100 plus récents seulement.
import { desc, inArray } from "drizzle-orm";
import { base, schema } from "../donnees/db";

const MAX_REJETES = 100;

export async function contenusEcartes() {
  const db = await base();
  const l = await db.select().from(schema.signalements).where(inArray(schema.signalements.traitement, ["rejete", "police"])).orderBy(desc(schema.signalements.creeLe)).limit(MAX_REJETES);
  return l.map((s) => ({
    id: s.id,
    texte: s.texte,
    creeLe: s.creeLe,
    traitement: s.traitement,
    motif: (s.reponseIa as { motif_rejet?: string } | null)?.motif_rejet ?? null,
    photo: s.photoId ? `/api/photos/${s.photoId}` : null,
  }));
}
