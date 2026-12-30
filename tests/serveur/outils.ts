// Base Postgres temporaire et vraie ville d'Aix : ces tests traversent toute la chaîne du serveur, sans navigateur.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dossier = mkdtempSync(path.join(tmpdir(), "miciud-test-"));
process.env.PGLITE_DIR = path.join(dossier, "base");
process.env.IA_FOURNISSEUR = "simulation";
// ESSAI_PG : adresse d'un Postgres jetable, pour rejouer ces tests sur la même base qu'en ligne (ils la vident).
if (process.env.ESSAI_PG) process.env.DATABASE_URL = process.env.ESSAI_PG;
else delete process.env.DATABASE_URL;
delete process.env.NETLIFY_DB_URL;

export async function nettoyer() {
  const { fermerBase } = await import("../../src/donnees/db");
  await fermerBase();
  rmSync(dossier, { recursive: true, force: true, maxRetries: 3 });
}

let numero = 0;
/** Un signalement d'habitant, avec un navigateur différent à chaque fois sauf précision. */
export const signalement = (plus: Record<string, unknown> = {}) => ({
  photoBase64: null,
  mime: null,
  exempleId: "exemple-nid-de-poule",
  texte: "",
  position: [5.4474, 43.5297] as [number, number],
  sourcePosition: "navigateur" as const,
  navigateurId: `navigateur-${++numero}`,
  contact: null,
  floutageOk: true,
  origine: "synthetique" as const,
  ...plus,
});
