// Ville active : fichiers lus une fois, validés, mis en mémoire avec le réseau des rues.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { fichiersVille, validerFichiersVille, type DonneesVille, type Organismes } from "../domaine/fichier-ville";
import { Graphe } from "../domaine/graphe";
import type { LieuSensible } from "../domaine/regles-signalement";
import type { Position } from "../domaine/geo";

export const DOSSIER_VILLES = path.join(process.cwd(), "villes");
export const VILLE_PAR_DEFAUT = "aix-en-provence";

export interface VilleChargee extends DonneesVille {
  slug: string;
  graphe: Graphe;
  lieuxSensibles: LieuSensible[];
  tronconsParId: Map<string, DonneesVille["troncons"]["features"][number]>;
  obstaclesPositions: Position[];
}

const cache = (globalThis as unknown as { __villes?: Map<string, Promise<VilleChargee>> }).__villes ??= new Map();
(globalThis as unknown as { __villes?: Map<string, Promise<VilleChargee>> }).__villes = cache;

export async function lireDossierVille(dossier: string) {
  const textes: Partial<Record<keyof typeof fichiersVille, string>> = {};
  for (const [cle, nom] of Object.entries(fichiersVille)) {
    if (cle === "lisezmoi") continue;
    try {
      textes[cle as keyof typeof fichiersVille] = await readFile(path.join(dossier, nom), "utf8");
    } catch {
      /* le validateur signale le fichier manquant */
    }
  }
  return validerFichiersVille(textes);
}

async function charger(slug: string, dossier: string, organismesModifies: unknown): Promise<VilleChargee> {
  const v = await lireDossierVille(dossier);
  if (!v.ok) throw new Error(`Fichier ville « ${slug} » invalide : ${v.erreurs.join(" ; ")}`);
  const d = v.donnees;
  const graphe = new Graphe(
    d.troncons.features.map((t) => ({
      id: t.properties.id,
      de: t.properties.de,
      a: t.properties.a,
      sens_unique: t.properties.sens_unique,
      longueur_m: t.properties.longueur_m,
      categorie: t.properties.categorie_voie,
      limite_kmh: t.properties.vitesse_max_kmh,
      acces_restreint: t.properties.acces_restreint,
      coords: t.geometry.coordinates as Position[],
    })),
  );
  const lieuxSensibles: LieuSensible[] = [...d.equipements.features, ...d.arrets.features]
    .filter((e) => e.properties.sensible)
    .map((e) => ({ id: e.properties.id, type: e.properties.type, nom: e.properties.nom, position: e.geometry.coordinates as Position }));
  return {
    ...d,
    organismes: (organismesModifies as Organismes | null) ?? d.organismes,
    slug,
    graphe,
    lieuxSensibles,
    tronconsParId: new Map(d.troncons.features.map((t) => [t.properties.id, t])),
    obstaclesPositions: d.obstacles.features.map((o) => o.geometry.coordinates as Position),
  };
}

// La ville active ne change presque jamais, mais chaque appel la demande : gardée une minute en mémoire.
const DUREE_VILLE_ACTIVE_MS = 60_000;
let villeActive: { slug: string; jusqua: number } | null = null;

/** Slug de la ville active. À la première utilisation, Aix est enregistrée et activée. */
export async function slugVilleActive(): Promise<string> {
  if (villeActive && villeActive.jusqua > Date.now()) return villeActive.slug;
  const db = await base();
  const active = await db.select({ slug: schema.villes.slug }).from(schema.villes).where(eq(schema.villes.actif, true)).limit(1);
  if (active[0]) {
    villeActive = { slug: active[0].slug, jusqua: Date.now() + DUREE_VILLE_ACTIVE_MS };
    return active[0].slug;
  }
  const existante = await db.select().from(schema.villes).where(eq(schema.villes.slug, VILLE_PAR_DEFAUT)).limit(1);
  if (existante[0]) await db.update(schema.villes).set({ actif: true }).where(eq(schema.villes.slug, VILLE_PAR_DEFAUT));
  else await db.insert(schema.villes).values({ slug: VILLE_PAR_DEFAUT, nom: "Aix-en-Provence", actif: true, dossier: VILLE_PAR_DEFAUT }).onConflictDoNothing();
  return VILLE_PAR_DEFAUT;
}

export async function ville(slug?: string): Promise<VilleChargee> {
  const s = slug ?? (await slugVilleActive());
  let p = cache.get(s);
  if (!p) {
    const db = await base();
    const ligne = (await db.select().from(schema.villes).where(eq(schema.villes.slug, s)).limit(1))[0];
    const dossier = path.join(DOSSIER_VILLES, ligne?.dossier ?? s);
    p = charger(s, dossier, ligne?.organismes ?? null);
    p.catch(() => cache.delete(s));
    cache.set(s, p);
  }
  return p;
}

export function oublierVille(slug: string) {
  cache.delete(slug);
  villeActive = null;
}
