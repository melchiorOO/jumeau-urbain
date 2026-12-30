// Habitant : envoi d'un signalement. Route ouverte, limitée en nombre d'envois.
import { z } from "zod";
import { corpsValide, ipDe, limiter, ok, route } from "@/serveur/api";
import { recevoirSignalement } from "@/serveur/incidents";
import { verifierPhoto } from "@/serveur/photos";

const schemaEnvoi = z.object({
  envoiId: z.string().uuid().nullable().default(null),
  photo: z.string().max(700_000).nullable(),
  exempleId: z.string().max(60).nullable(),
  texte: z.string().max(500).default(""),
  position: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  sourcePosition: z.enum(["navigateur", "exif", "manuelle"]),
  navigateurId: z.string().min(8).max(64),
  contact: z.string().max(120).nullable(),
  floutageOk: z.boolean().default(false),
});

export const POST = route(async (request) => {
  limiter(`signal:${ipDe(request)}`, 30, 10 * 60_000);
  const e = await corpsValide(request, schemaEnvoi);
  limiter(`signal-nav:${e.navigateurId}`, 15, 10 * 60_000);
  const photo = e.photo ? verifierPhoto(e.photo) : null;
  const r = await recevoirSignalement({
    envoiId: e.envoiId,
    photoBase64: photo?.base64 ?? null,
    mime: photo?.mime ?? null,
    exempleId: e.exempleId,
    texte: e.texte.trim(),
    position: e.position,
    sourcePosition: e.sourcePosition,
    navigateurId: e.navigateurId,
    contact: e.contact?.trim() || null,
    floutageOk: e.floutageOk,
  });
  return ok(r);
});
