// Photos : type et taille vérifiés, EXIF retiré avant enregistrement (section 11).
import { eq } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { ErreurApi } from "./erreurs";
import { nouvelId } from "./incidents";

export const TAILLE_MAX_OCTETS = 450 * 1024; // 400 Ko visés côté navigateur, petite marge

function typeReel(o: Buffer): string | null {
  if (o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff) return "image/jpeg";
  if (o.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (o.subarray(0, 4).toString("ascii") === "RIFF" && o.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}

/** Retire les segments APP1 (EXIF, XMP) et APP13 d'un JPEG : position GPS, appareil, date. */
export function retirerExif(o: Buffer): Buffer {
  if (typeReel(o) !== "image/jpeg") return o;
  const morceaux: Buffer[] = [o.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= o.length && o[i] === 0xff) {
    const marqueur = o[i + 1];
    if (marqueur === 0xda) break; // début de l'image : on garde la suite telle quelle
    const longueur = o.readUInt16BE(i + 2);
    if (marqueur !== 0xe1 && marqueur !== 0xed) morceaux.push(o.subarray(i, i + 2 + longueur));
    i += 2 + longueur;
  }
  morceaux.push(o.subarray(i));
  return Buffer.concat(morceaux);
}

export function verifierPhoto(base64: string): { mime: string; base64: string } {
  let o: Buffer;
  try {
    o = Buffer.from(base64, "base64");
  } catch {
    throw new ErreurApi(400, "Photo illisible.");
  }
  if (o.length === 0) throw new ErreurApi(400, "Photo vide.");
  if (o.length > TAILLE_MAX_OCTETS) throw new ErreurApi(413, "Photo trop lourde (400 Ko au plus après compression).");
  const mime = typeReel(o);
  if (!mime) throw new ErreurApi(415, "Format de photo non accepté (JPEG, PNG ou WebP).");
  return { mime, base64: retirerExif(o).toString("base64") };
}

export async function enregistrerPhoto(base64: string, restreinte = false) {
  const p = verifierPhoto(base64);
  const db = await base();
  const id = nouvelId();
  await db.insert(schema.photos).values({ id, mime: p.mime, donnees: p.base64, taille: Math.round((p.base64.length * 3) / 4), restreinte });
  return id;
}

export async function lirePhoto(id: string) {
  const db = await base();
  return (await db.select().from(schema.photos).where(eq(schema.photos.id, id)))[0] ?? null;
}
