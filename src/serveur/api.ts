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
      refuserAutreSite(request);
      return await fn(request, ctx);
    } catch (e) {
      if (e instanceof ErreurApi) return erreur(e.status, e.message, e.details);
      console.error("[api]", request.method, new URL(request.url).pathname, e);
      return erreur(500, "Erreur interne. Réessayez dans un instant.");
    }
  };
}

/**
 * Une page d'un autre site ne doit pas pouvoir écrire à la place du visiteur (surtout en accès libre, sans cookie).
 * Le navigateur pose lui-même ces en-têtes ; un appel hors navigateur n'en a pas, et reste soumis aux codes.
 */
export function refuserAutreSite(request: Request) {
  if (request.method === "GET" || request.method === "HEAD") return;
  const refus = () => new ErreurApi(403, "Requête refusée : elle ne vient pas de cette page.");
  const site = request.headers.get("sec-fetch-site");
  if (site) {
    if (site !== "same-origin" && site !== "none") throw refus();
    return;
  }
  // En http sur le réseau local, le navigateur n'envoie que l'origine.
  const origine = request.headers.get("origin");
  if (!origine) return;
  const hote = request.headers.get("host") ?? new URL(request.url).host;
  if (!URL.canParse(origine) || new URL(origine).host !== hote) throw refus();
}

export function exiger(request: Request, role: Role): Session {
  const s = sessionDeRequete(request);
  if (!s) throw new ErreurApi(401, "Code d'accès requis.");
  if (!autorise(s, role)) throw new ErreurApi(403, "Cet espace est réservé à la mairie.");
  return s;
}

// Au-dessus de la plus grosse photo acceptée (700 000 caractères).
const CORPS_MAX_OCTETS = 1_000_000;

/** Lit le corps en s'arrêtant à la limite : un envoi énorme ne remplit pas la mémoire. */
async function lireCorps(request: Request): Promise<string> {
  const tropGros = () => new ErreurApi(413, "Envoi trop volumineux.");
  if (Number(request.headers.get("content-length") ?? 0) > CORPS_MAX_OCTETS) throw tropGros();
  if (!request.body) return "";
  const decodeur = new TextDecoder();
  let texte = "";
  let taille = 0;
  for await (const morceau of request.body as unknown as AsyncIterable<Uint8Array>) {
    taille += morceau.byteLength;
    if (taille > CORPS_MAX_OCTETS) throw tropGros();
    texte += decodeur.decode(morceau, { stream: true });
  }
  return texte + decodeur.decode();
}

export async function corpsValide<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let brut: unknown;
  try {
    brut = JSON.parse(await lireCorps(request));
  } catch (e) {
    if (e instanceof ErreurApi) throw e;
    throw new ErreurApi(400, "Requête illisible.");
  }
  const r = schema.safeParse(brut);
  if (!r.success) throw new ErreurApi(400, "Données invalides.", r.error.issues.slice(0, 5).map((i) => `${i.path.join(".")} : ${i.message}`));
  return r.data;
}

// Limitation simple en mémoire : suffisante pour un seul serveur de démonstration.
const compteurs = new Map<string, { envois: number[]; oubliLe: number }>();
const COMPTEURS_MAX = 5000;
export function limiter(cle: string, max: number, fenetreMs: number) {
  verifierLimite(cle, max, fenetreMs);
  compter(cle, fenetreMs);
}

const recents = (cle: string, fenetreMs: number) => (compteurs.get(cle)?.envois ?? []).filter((t) => Date.now() - t < fenetreMs);

/** Refuse si la limite est atteinte, sans rien compter : pour ne compter ensuite que les échecs. */
export function verifierLimite(cle: string, max: number, fenetreMs: number) {
  if (recents(cle, fenetreMs).length >= max) throw new ErreurApi(429, "Trop d'envois en peu de temps. Réessayez dans quelques minutes.");
}

export function compter(cle: string, fenetreMs: number) {
  const maintenant = Date.now();
  // Les visiteurs partis sont oubliés : la mémoire ne grossit pas sans fin.
  if (compteurs.size > COMPTEURS_MAX) for (const [c, x] of compteurs) if (x.oubliLe < maintenant) compteurs.delete(c);
  // Toujours trop : les plus anciens partent (une Map garde l'ordre d'arrivée).
  if (compteurs.size > COMPTEURS_MAX) for (const c of [...compteurs.keys()].slice(0, COMPTEURS_MAX / 10)) if (c !== "code-echecs") compteurs.delete(c);
  compteurs.set(cle, { envois: [...recents(cle, fenetreMs), maintenant], oubliLe: maintenant + fenetreMs });
}

/** Vrai sur le site en ligne : ces variables sont posées par Netlify, jamais par un visiteur. */
const surNetlify = () => Boolean(process.env.NETLIFY || process.env.SITE_ID || process.env.NETLIFY_DB_URL);

/** Adresse du visiteur. Seul l'en-tête posé par l'hébergeur en place compte : les autres peuvent être inventés. */
export function ipDe(request: Request) {
  if (surNetlify()) return request.headers.get("x-nf-client-connection-ip") ?? "inconnue";
  return request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}
