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
    .then((j) => j.data?.fondCarte ?? "https://tiles.openfreemap.org/styles/positron")
    .catch(() => "https://tiles.openfreemap.org/styles/positron");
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

/**
 * Recolore le fond clair « positron » dans l'esprit des Plans d'Apple (DA du 30 déc. 2026) :
 * terre chaude, parcs verts, eau bleue, grands axes jaunâtres, textes gris doux.
 * Sans effet si une couche n'existe pas (autre fond choisi dans .env).
 */
export function adoucirFond(c: CarteMapLibre) {
  const peindre = (id: string, prop: string, valeur: unknown) => {
    if (c.getLayer(id)) c.setPaintProperty(id, prop as never, valeur as never);
  };
  peindre("background", "background-color", "#f5f3ee");
  peindre("landuse_residential", "fill-color", "#efece6");
  peindre("park", "fill-color", "#d3eac2");
  peindre("landcover_wood", "fill-color", "#cfe6bd");
  peindre("water", "fill-color", "#a9d3f2");
  peindre("waterway", "line-color", "#a9d3f2");
  peindre("building", "fill-color", "#e9e5de");
  peindre("building", "fill-outline-color", "#ddd8cf");
  peindre("highway_minor", "line-color", "#ffffff");
  peindre("highway_path", "line-color", "#fbfaf7");
  peindre("highway_major_casing", "line-color", "#e4dcc8");
  peindre("highway_major_inner", "line-color", "#fdf3c4");
  peindre("highway_major_subtle", "line-color", "#f7eab1");
  peindre("highway_motorway_casing", "line-color", "#eccf86");
  peindre("highway_motorway_inner", "line-color", "#ffe08a");
  peindre("highway_motorway_bridge_casing", "line-color", "#eccf86");
  peindre("highway_motorway_bridge_inner", "line-color", "#ffe08a");
  for (const id of ["highway-name-minor", "highway-name-major", "highway-name-path"]) {
    peindre(id, "text-color", "#7b7b80");
    peindre(id, "text-halo-color", "#ffffff");
  }
  for (const id of ["label_village", "label_town", "label_city", "label_other"]) peindre(id, "text-color", "#3a3a40");
  peindre("water_name_point_label", "text-color", "#3d7fb5");
  peindre("water_name_line_label", "text-color", "#3d7fb5");
}

type Emprise = [number, number, number, number];

/** Agrandit une emprise de d kilomètres de chaque côté. */
export function elargir([o, s, e, n]: Emprise, km: number): Emprise {
  const dLat = km / 111.32;
  const dLon = km / (111.32 * Math.cos((((s + n) / 2) * Math.PI) / 180));
  return [o - dLon, s - dLat, e + dLon, n + dLat];
}

/**
 * Voile autour de la commune : opaque au-delà de 10 km, il s'estompe en anneaux vers la commune
 * pour éviter une coupure nette. Chaque anneau est un « monde moins un rectangle ».
 */
export function voileHorsCommune(emprise: Emprise): GeoJSON.FeatureCollection {
  // Un « monde » de 300 km suffit : la carte ne sort pas de 12 km. Un vrai planisphère casse le découpage.
  const rectDirect = ([o, s, e, n]: Emprise): [number, number][] => [[o, s], [e, s], [e, n], [o, n], [o, s]];
  const rect = ([o, s, e, n]: Emprise): [number, number][] => [[o, s], [o, n], [e, n], [e, s], [o, s]];
  const monde = rectDirect(elargir(emprise, 300));
  const paliers = [1.5, 3, 4.5, 6, 7.5, 9, 10];
  return {
    type: "FeatureCollection",
    features: paliers.map((km) => ({ type: "Feature", properties: { km }, geometry: { type: "Polygon", coordinates: [monde, rect(elargir(emprise, km))] } })),
  };
}
