// Palettes de la carte, appliquées au fond OpenFreeMap « liberty » (et, à défaut, « positron »).
// Une couche absente est ignorée : changer de fond dans .env ne casse rien.
import type { FilterSpecification, StyleSpecification } from "maplibre-gl";

export interface ThemeCarte {
  nom: NomTheme;
  libelle: string;
  sombre: boolean;
  fond: string;
  residentiel: string;
  parc: string;
  bois: string;
  sport: string;
  cimetiere: string;
  hopital: string;
  ecole: string;
  eau: string;
  sable: string;
  batiment: string;
  batimentBord: string;
  batiment3d: string;
  rue: string;
  rueBord: string;
  secondaire: string;
  principale: string;
  principaleBord: string;
  autoroute: string;
  autorouteBord: string;
  rail: string;
  texte: string;
  texteHalo: string;
  texteRue: string;
  texteEau: string;
  hors: string; // tout ce qui est en dehors de la commune
  encre: string; // contour de la commune, anneau de sélection
}

export type NomTheme = "vif" | "nuit" | "contraste";

export const themes: Record<NomTheme, ThemeCarte> = {
  // Façon Waze / Plans : rues blanches bien cerclées sur un sol plus soutenu, axes jaunes et orange francs,
  // parcs et eau saturés. L'écart de clarté entre la rue et le sol est ce qui rend la carte lisible.
  vif: {
    nom: "vif", libelle: "Plan vif", sombre: false,
    fond: "#e3e8dd", residentiel: "#dde3e9", parc: "#8fd873", bois: "#62b956", sport: "#6fcf9b", cimetiere: "#a9d49b", hopital: "#ffcdd6", ecole: "#ffe9b3", eau: "#2f9df4", sable: "#f3dc96",
    batiment: "#c9d2dc", batimentBord: "#b4c0cd", batiment3d: "#d3dbe4",
    rue: "#ffffff", rueBord: "#8f9fb0", secondaire: "#ffe46b", principale: "#ffbf1f", principaleBord: "#b97a00", autoroute: "#ff7a2f", autorouteBord: "#b94708", rail: "#7d8896",
    texte: "#0f141a", texteHalo: "#ffffff", texteRue: "#2c3542", texteEau: "#0b4f8a", hors: "#f7f8fa", encre: "#1c1c24",
  },
  // Sombre façon conduite de nuit : les épingles et l'itinéraire ressortent.
  nuit: {
    nom: "nuit", libelle: "Nuit", sombre: true,
    fond: "#191c23", residentiel: "#1e222a", parc: "#1d3b2b", bois: "#1a3a28", sport: "#1f3d33", cimetiere: "#1f3328", hopital: "#3b2430", ecole: "#3a3324", eau: "#16395a", sable: "#3a3526",
    batiment: "#262a33", batimentBord: "#2e333d", batiment3d: "#2c313b",
    rue: "#333945", rueBord: "#191c23", secondaire: "#454d5c", principale: "#7a6531", principaleBord: "#191c23", autoroute: "#a9592c", autorouteBord: "#191c23", rail: "#3d4350",
    texte: "#e3e6eb", texteHalo: "#191c23", texteRue: "#9ba3b0", texteEau: "#6fb2e8", hors: "#0d0f14", encre: "#ffffff",
  },
  // Blanc net et contrasté, accents de la DA (corail sur les autoroutes).
  contraste: {
    nom: "contraste", libelle: "Contraste", sombre: false,
    fond: "#ffffff", residentiel: "#f3f5f9", parc: "#c5ecb0", bois: "#a7dd92", sport: "#b4e6c4", cimetiere: "#d6ebcf", hopital: "#ffd9df", ecole: "#fff0c6", eau: "#92d3ff", sable: "#fbefc8",
    batiment: "#e8ecf2", batimentBord: "#dbe0e8", batiment3d: "#e9edf3",
    rue: "#ffffff", rueBord: "#dde2ea", secondaire: "#fff4bf", principale: "#ffcc47", principaleBord: "#e6ae2a", autoroute: "#ff7a59", autorouteBord: "#e55f3f", rail: "#c4cad3",
    texte: "#1c1c24", texteHalo: "#ffffff", texteRue: "#4d5562", texteEau: "#1b6cb0", hors: "#f0f2f5", encre: "#1c1c24",
  },
};

export const THEME_PAR_DEFAUT: NomTheme = "vif";
const CLE = "ju_theme_carte";

/** Thème choisi : ?theme= dans l'adresse (aperçu), sinon le dernier choisi sur cet appareil, sinon le défaut. */
export function themeActif(): ThemeCarte {
  if (typeof window === "undefined") return themes[THEME_PAR_DEFAUT];
  const demande = new URLSearchParams(window.location.search).get("theme") ?? localStorage.getItem(CLE);
  return themes[(demande && demande in themes ? demande : THEME_PAR_DEFAUT) as NomTheme];
}
export function choisirTheme(nom: NomTheme) {
  localStorage.setItem(CLE, nom);
}

/** Largeur des rues (px par niveau de zoom) : plus épaisses que dans le fond d'origine, comme dans une app de conduite. */
const largeurs = {
  rue: [[13, 1.2], [15, 5], [17, 15], [20, 46]],
  secondaire: [[11, 1], [13, 3.5], [15, 9], [17, 20], [20, 56]],
  principale: [[9, 1.5], [12, 4], [15, 12], [17, 24], [20, 64]],
} as const;
const CERCLE_PX = 1.6; // liseré de chaque côté
function largeurDe(id: string): readonly (readonly [number, number])[] | null {
  if (!/^(road|tunnel|bridge)_/.test(id) || /rail|path|link|one_way|area/.test(id)) return null;
  if (/trunk_primary/.test(id)) return largeurs.principale;
  if (/secondary_tertiary/.test(id)) return largeurs.secondaire;
  if (/_(minor|street)(_casing)?$/.test(id)) return largeurs.rue;
  return null;
}

/** Couleur d'une couche du fond selon son nom (liberty et positron). null : couche laissée telle quelle. */
function couleurDe(id: string, t: ThemeCarte): string | null {
  if (/^(road|tunnel|bridge|highway)_.*(rail).*hatching/.test(id)) return t.rail;
  if (/rail/.test(id) && /^(road|tunnel|bridge|railway)/.test(id)) return t.rail;
  if (/motorway.*casing/.test(id)) return t.autorouteBord;
  if (/(trunk_primary|highway_major).*casing/.test(id)) return t.principaleBord;
  if (/casing/.test(id) && /^(road|tunnel|bridge|highway)/.test(id)) return t.rueBord;
  if (/motorway/.test(id) && /^(road|tunnel|bridge|highway)/.test(id)) return t.autoroute;
  if (/trunk_primary|highway_major_inner/.test(id)) return t.principale;
  if (/secondary_tertiary|highway_major_subtle/.test(id)) return t.secondaire;
  if (/^(road|tunnel|bridge|highway)_(minor|street|link|service_track|path|pedestrian)/.test(id) || /path_pedestrian/.test(id)) return t.rue;
  return null;
}

/**
 * Peint le style AVANT la création de la carte (copie, l'original n'est pas touché). Repeindre une carte
 * déjà chargée faisait calculer toutes les tuiles deux fois : épingles en retard et couleurs qui sautent.
 */
export function peindreStyle(original: StyleSpecification, t: ThemeCarte): StyleSpecification {
  const style = structuredClone(original);
  const couches = new Map(style.layers.map((l) => [l.id, l as { id: string; paint?: Record<string, unknown>; layout?: Record<string, unknown>; filter?: FilterSpecification }]));
  const peindre = (id: string, prop: string, valeur: unknown) => {
    const l = couches.get(id);
    if (l) l.paint = { ...l.paint, [prop]: valeur };
  };
  const masquer = (id: string) => {
    const l = couches.get(id);
    if (l) l.layout = { ...l.layout, visibility: "none" };
  };
  peindre("background", "background-color", t.fond);
  masquer("natural_earth");
  masquer("road_area_pattern");
  // Les points d'intérêt du fond (cafés, boutiques, arrêts) masqueraient les incidents ; les arrêts de bus
  // utiles au score viennent du fichier ville (couche « Équipements »).
  for (const id of ["poi_r20", "poi_r7", "poi_r1", "poi_transit"]) masquer(id);
  const surfaces: [string, string][] = [
    ["park", t.parc], ["landcover_grass", t.parc], ["landcover_wetland", t.parc], ["landcover_wood", t.bois], ["landuse_residential", t.residentiel],
    ["landuse_pitch", t.sport], ["landuse_track", t.sport], ["landuse_cemetery", t.cimetiere], ["landuse_hospital", t.hopital], ["landuse_school", t.ecole],
    ["landcover_sand", t.sable], ["aeroway_fill", t.residentiel], ["water", t.eau], ["building", t.batiment],
  ];
  // Les piscines privées font des confettis bleus qui cachent les vrais plans d'eau.
  const eau = couches.get("water");
  if (eau) eau.filter = ["all", eau.filter ?? true, ["!=", ["get", "class"], "swimming_pool"]] as FilterSpecification;
  for (const [id, couleur] of surfaces) {
    peindre(id, "fill-color", couleur);
    peindre(id, "fill-opacity", 1);
  }
  peindre("park_outline", "line-color", t.bois);
  peindre("park_outline", "line-opacity", 0.4);
  peindre("building", "fill-outline-color", t.batimentBord);
  peindre("building-3d", "fill-extrusion-color", t.batiment3d);
  peindre("building-3d", "fill-extrusion-opacity", 0.55);
  for (const id of ["waterway_river", "waterway_other", "waterway_tunnel", "waterway"]) peindre(id, "line-color", t.eau);
  for (const l of style.layers) {
    if (l.type === "line") {
      const couleur = couleurDe(l.id, t);
      if (couleur) peindre(l.id, "line-color", couleur);
      const paliers = largeurDe(l.id);
      const bord = /casing/.test(l.id) ? 2 * CERCLE_PX : 0;
      if (paliers) peindre(l.id, "line-width", ["interpolate", ["exponential", 1.4], ["zoom"], ...paliers.flatMap(([z, w]) => [z, w + bord * Math.min(1, w / 4)])]);
    }
    if (l.type === "line" && /^boundary/.test(l.id)) peindre(l.id, "line-color", t.texteRue);
    if (l.type === "symbol") {
      const eau = /water/.test(l.id);
      const rue = /highway-name|road_/.test(l.id);
      if (/shield|one_way|poi_transit|airport/.test(l.id)) continue;
      peindre(l.id, "text-color", eau ? t.texteEau : rue ? t.texteRue : t.texte);
      peindre(l.id, "text-halo-color", t.texteHalo);
      peindre(l.id, "text-halo-width", 1.8);
    }
  }
  return style;
}
