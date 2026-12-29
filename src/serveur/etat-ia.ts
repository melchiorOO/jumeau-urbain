// État de l'IA pour la mairie : mode choisi, clé présente ou non (jamais sa valeur), fiabilité mesurée.
import { eq, inArray } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { fiabilite } from "../domaine/fiabilite";
import type { ResultatAnalyse } from "../ia/analyse";

export function modeIa() {
  const fournisseur = (process.env.IA_FOURNISSEUR || "simulation").trim().toLowerCase();
  const cle = fournisseur === "gemini" ? process.env.GEMINI_API_KEY : fournisseur === "mistral" ? process.env.MISTRAL_API_KEY : null;
  const modele = fournisseur === "gemini" ? process.env.GEMINI_MODELE : fournisseur === "mistral" ? process.env.MISTRAL_MODELE : null;
  return { fournisseur, clePresente: !!cle, modele: modele || null, pret: fournisseur === "simulation" || (!!cle && !!modele) };
}

export async function etatIa(slug: string) {
  const db = await base();
  const sigs = await db.select().from(schema.signalements).where(eq(schema.signalements.ville, slug));
  const terrain = sigs.filter((s) => s.origine === "terrain");
  const ids = [...new Set(terrain.map((s) => s.incidentId).filter((x): x is string => !!x))];
  const cats = new Map((ids.length ? await db.select({ id: schema.incidents.id, categorie: schema.incidents.categorie }).from(schema.incidents).where(inArray(schema.incidents.id, ids)) : []).map((i) => [i.id, i.categorie]));
  const reponse = (s: (typeof sigs)[number]) => (s.reponseIa ?? {}) as Partial<ResultatAnalyse>;
  const valides = terrain.filter((s) => s.traitement !== "police" && s.traitement !== "rejete");
  const parFournisseur: Record<string, number> = {};
  for (const s of terrain) {
    const f = reponse(s).fournisseur ?? "simulation";
    parFournisseur[f] = (parFournisseur[f] ?? 0) + 1;
  }
  return {
    mode: modeIa(),
    signalementsTerrain: terrain.length,
    parFournisseur,
    sansEnvoiFauteDeFloutage: terrain.filter((s) => /Floutage non confirmé/.test(reponse(s).erreur ?? "")).length,
    replisPanne: terrain.filter((s) => /IA indisponible/.test(reponse(s).erreur ?? "")).length,
    rejetes: terrain.filter((s) => s.traitement === "rejete").length,
    police: terrain.filter((s) => s.traitement === "police").length,
    fiabilite: fiabilite(
      valides.map((s) => ({
        categorieIa: s.categorieIa,
        categorieConfirmee: s.categorieConfirmee,
        categorieFinale: s.incidentId ? cats.get(s.incidentId) ?? null : null,
        simulee: reponse(s).simulee ?? true,
      })),
    ),
  };
}
