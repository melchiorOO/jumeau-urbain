// Droits contrôlés côté serveur (section 4). Cookie signé, sans compte : un code de démo par rôle.
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export type Role = "agent" | "mairie";
export interface Session {
  role: Role;
  id: string; // identifiant de session non nominatif (sert aux passages, jamais à classer un agent)
  exp: number;
}

export const NOM_COOKIE = "ju_session";
const DUREE_S = 60 * 60 * 12;

function secret(): string {
  const s = process.env.SECRET_SESSION;
  if (!s || s.length < 16) throw new Error("SECRET_SESSION manquant : lancez « npm run v1 », qui le génère dans .env.");
  return s;
}

function signer(charge: string) {
  return createHmac("sha256", secret()).update(charge).digest("base64url");
}

export function creerJeton(role: Role): { jeton: string; session: Session } {
  const session: Session = { role, id: randomUUID().slice(0, 8), exp: Math.floor(Date.now() / 1000) + DUREE_S };
  const charge = Buffer.from(JSON.stringify(session)).toString("base64url");
  return { jeton: `${charge}.${signer(charge)}`, session };
}

export function lireJeton(jeton: string | undefined | null): Session | null {
  if (!jeton) return null;
  const [charge, signature] = jeton.split(".");
  if (!charge || !signature) return null;
  const attendu = Buffer.from(signer(charge));
  const recu = Buffer.from(signature);
  if (attendu.length !== recu.length || !timingSafeEqual(attendu, recu)) return null;
  try {
    const s = JSON.parse(Buffer.from(charge, "base64url").toString()) as Session;
    if (s.exp < Date.now() / 1000 || (s.role !== "agent" && s.role !== "mairie")) return null;
    return s;
  } catch {
    return null;
  }
}

/** Compare un code saisi aux codes de .env, en temps constant. */
export function roleDuCode(code: string): Role | null {
  const egal = (a: string, b: string | undefined) => {
    if (!b) return false;
    const x = Buffer.from(a.trim());
    const y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
  };
  if (egal(code, process.env.CODE_MAIRIE)) return "mairie";
  if (egal(code, process.env.CODE_AGENT)) return "agent";
  return null;
}

/** La mairie a aussi les droits de l'agent. */
export function autorise(session: Session | null, requis: Role): boolean {
  if (!session) return false;
  return requis === "agent" ? true : session.role === "mairie";
}

export function lireCookie(request: Request, nom = NOM_COOKIE): string | null {
  const brut = request.headers.get("cookie") ?? "";
  for (const morceau of brut.split(/;\s*/)) {
    const i = morceau.indexOf("=");
    if (i > 0 && morceau.slice(0, i) === nom) return decodeURIComponent(morceau.slice(i + 1));
  }
  return null;
}

/**
 * Accès sans code, demandé le 30 décembre 2026 (« pas d'authentification pour l'instant »).
 * Seulement pour une requête arrivée directement sur ce PC ou son réseau local : à travers le tunnel
 * (en-tête Cloudflare présent ou adresse publique), les codes restent exigés. ACCES_LIBRE=0 le coupe.
 */
export function accesLibre(request: Request): boolean {
  if (process.env.ACCES_LIBRE === "0") return false;
  if (request.headers.get("cf-connecting-ip") || request.headers.get("cf-ray")) return false;
  const hote = (request.headers.get("host") ?? new URL(request.url).host).replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
  return hote === "localhost" || hote === "::1" || /^127\./.test(hote) || /^192\.168\./.test(hote) || /^10\./.test(hote) || /^172\.(1[6-9]|2\d|3[01])\./.test(hote);
}

const SESSION_LIBRE: Session = { role: "mairie", id: "libre", exp: Number.MAX_SAFE_INTEGER };

export function sessionDeRequete(request: Request): Session | null {
  return lireJeton(lireCookie(request)) ?? (accesLibre(request) ? SESSION_LIBRE : null);
}

/** Cookie sécurisé : httpOnly, SameSite, Secure dès que la page arrive en HTTPS (tunnel). */
export function enteteCookie(request: Request, valeur: string, maxAge: number): string {
  const https = request.headers.get("x-forwarded-proto") === "https" || new URL(request.url).protocol === "https:";
  return `${NOM_COOKIE}=${encodeURIComponent(valeur)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${https ? "; Secure" : ""}`;
}

export { DUREE_S };
