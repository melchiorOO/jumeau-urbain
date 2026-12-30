// Petits outils communs aux routes API : enveloppe de réponse, droits, validation, limitation des envois.
import { connection } from "next/server";
import type { z } from "zod";
import { autorise, sessionDeRequete, type Role, type Session } from "./session";

export function ok<T>(data: T, init?: ResponseInit) {
  return Response.json({ ok: true, data, erreur: null }, init);
}

export function erreur(status: number, message: string, details?: unknown) {
  return Response.json({ ok: false, data: null, erreur: message, details: details ?? null }, { status });
}

import { ErreurApi } from "./erreurs";
export { ErreurApi };

/** Enveloppe toutes les routes : la base n'est jamais lue pendant la construction, les erreurs restent lisibles. */
export function route(fn: (request: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>) {
  return async (request: Request, ctx: { params: Promise<Record<string, string>> }) => {
    await connection();
    try {
      return await fn(request, ctx);
    } catch (e) {
      if (e instanceof ErreurApi) return erreur(e.status, e.message, e.details);
      console.error("[api]", request.method, new URL(request.url).pathname, e);
      return erreur(500, "Erreur interne. Réessayez dans un instant.");
    }
  };
}

export function exiger(request: Request, role: Role): Session {
  const s = sessionDeRequete(request);
  if (!s) throw new ErreurApi(401, "Code d'accès requis.");
  if (!autorise(s, role)) throw new ErreurApi(403, "Cet espace est réservé à la mairie.");
  return s;
}

export async function corpsValide<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let brut: unknown;
  try {
    brut = await request.json();
  } catch {
    throw new ErreurApi(400, "Requête illisible.");
  }
  const r = schema.safeParse(brut);
  if (!r.success) throw new ErreurApi(400, "Données invalides.", r.error.issues.slice(0, 5).map((i) => `${i.path.join(".")} : ${i.message}`));
  return r.data;
}

// Limitation simple en mémoire : suffisante pour un seul serveur de démonstration.
const compteurs = new Map<string, number[]>();
export function limiter(cle: string, max: number, fenetreMs: number) {
  const maintenant = Date.now();
  const liste = (compteurs.get(cle) ?? []).filter((t) => maintenant - t < fenetreMs);
  if (liste.length >= max) throw new ErreurApi(429, "Trop d'envois en peu de temps. Réessayez dans quelques minutes.");
  liste.push(maintenant);
  compteurs.set(cle, liste);
}

/** Adresse du visiteur. Sur Netlify, seul l'en-tête posé par Netlify compte : les autres peuvent être inventés. */
export function ipDe(request: Request) {
  const netlify = request.headers.get("x-nf-client-connection-ip");
  if (netlify) return netlify;
  return request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}
