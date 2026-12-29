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

/** Vérifie que le style du fond répond (2,5 s au plus), sinon renvoie le fond simple. */
export async function styleDeFond(): Promise<{ style: string | StyleSpecification; simple: boolean }> {
  const url = await adresseFond();
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const r = await fetch(url, { signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) throw new Error();
    return { style: url, simple: false };
  } catch {
    return { style: styleSimple, simple: true };
  }
}

export type { CarteMapLibre };
