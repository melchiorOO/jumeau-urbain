// Préparation sans risque, rejouable : .env avec codes de démo, worker de la carte copié dans public/.
import { existsSync, readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { randomBytes, randomInt } from "node:crypto";
import path from "node:path";

const RACINE = path.resolve(__dirname, "..");

export function lireEnv(): Record<string, string> {
  const f = path.join(RACINE, ".env");
  if (!existsSync(f)) return {};
  const res: Record<string, string> = {};
  for (const ligne of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = ligne.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) res[m[1]] = m[2].replace(/^"|"$/g, "");
  }
  return res;
}

/** Crée ou complète .env. Ne remplace jamais une valeur existante. */
export function preparerEnv(): Record<string, string> {
  const f = path.join(RACINE, ".env");
  const env = lireEnv();
  const ajouts: string[] = [];
  const code = () => String(randomInt(100000, 999999));
  if (!env.CODE_AGENT) ajouts.push(`CODE_AGENT=${(env.CODE_AGENT = code())}`);
  if (!env.CODE_MAIRIE) {
    let c = code();
    while (c === env.CODE_AGENT) c = code();
    ajouts.push(`CODE_MAIRIE=${(env.CODE_MAIRIE = c)}`);
  }
  if (!env.SECRET_SESSION) ajouts.push(`SECRET_SESSION=${(env.SECRET_SESSION = randomBytes(32).toString("hex"))}`);
  if (!env.IA_FOURNISSEUR) ajouts.push(`IA_FOURNISSEUR=${(env.IA_FOURNISSEUR = "simulation")}`);
  if (ajouts.length) {
    const entete = existsSync(f) ? "" : "# Généré au premier lancement. Ne pas mettre dans Git. Voir .env.example.\n";
    writeFileSync(f, (existsSync(f) ? readFileSync(f, "utf8").replace(/\s*$/, "\n") : entete) + ajouts.join("\n") + "\n");
  }
  return env;
}

export function copierWorkerCarte() {
  const src = path.join(RACINE, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs");
  const dest = path.join(RACINE, "public", "vendor", "maplibre-gl-worker.mjs");
  mkdirSync(path.dirname(dest), { recursive: true });
  copyFileSync(src, dest);
  // Floutage des visages : moteur MediaPipe servi par le site (pas de CDN externe).
  const wasm = path.join(RACINE, "node_modules", "@mediapipe", "tasks-vision", "wasm");
  const destWasm = path.join(RACINE, "public", "vendor", "mediapipe");
  mkdirSync(destWasm, { recursive: true });
  for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) copyFileSync(path.join(wasm, f), path.join(destWasm, f));
}

if (require.main === module) {
  // En ligne, les réglages viennent de l'hébergeur : pas de fichier .env.
  if (!process.env.NETLIFY) preparerEnv();
  copierWorkerCarte();
  console.log("Préparation faite : .env, worker de la carte et moteur de floutage.");
}
