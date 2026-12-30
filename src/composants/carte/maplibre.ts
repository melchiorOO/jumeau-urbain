// Chargement de MapLibre côté navigateur uniquement, avec son worker servi depuis /vendor.
// Fond OpenFreeMap (gratuit, sans clé, sans garantie) ; si le fond ne répond pas, fond simple.
import type { Map as CarteMapLibre, StyleSpecification } from "maplibre-gl";

let promesse: Promise<typeof import("maplibre-gl")> | null = null;

export function chargerMaplibre() {
  promesse ??= import("maplibre-gl").then((m) => {
    m.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
    return m;
  });
  return promesse;
}

export const ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>';

/** Fond de secours : aucun service extérieur, seulement les couches du fichier ville ajoutées ensuite. */
export const styleSimple: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: "fond", type: "background", paint: { "background-color": "#f2f1ee" } }],
};

let fondCache: Promise<string> | null = null;
export function adresseFond(): Promise<string> {
  fondCache ??= fetch("/api/config")
    .then((r) => r.json())
    .then((j) => j.data?.fondCarte ?? "https://tiles.openfreemap.org/styles/liberty")
    .catch(() => "https://tiles.openfreemap.org/styles/liberty");
  return fondCache;
}

/** Au-delà, on se passe du fond. Large exprès : sur une page chargée, 2,5 s ne suffisaient pas alors que le service répondait. */
const ATTENTE_FOND_MS = 10_000;

/** Charge le style du fond ; s'il ne répond pas, renvoie le fond simple. */
export async function styleDeFond(): Promise<{ style: StyleSpecification; simple: boolean }> {
  const url = await adresseFond();
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ATTENTE_FOND_MS);
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new Error();
    const style = (await r.json()) as StyleSpecification;
    clearTimeout(t);
    return { style, simple: false };
  } catch {
    return { style: styleSimple, simple: true };
  }
}

export type { CarteMapLibre };

type Emprise = [number, number, number, number];

/** Agrandit une emprise de d kilomètres de chaque côté. */
export function elargir([o, s, e, n]: Emprise, km: number): Emprise {
  const dLat = km / 111.32;
  const dLon = km / (111.32 * Math.cos((((s + n) / 2) * Math.PI) / 180));
  return [o - dLon, s - dLat, e + dLon, n + dLat];
}
