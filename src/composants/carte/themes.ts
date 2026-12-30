// Palettes de la carte, appliquées au fond OpenFreeMap « liberty » (et, à défaut, « positron »).
// Une couche absente est ignorée : changer de fond dans .env ne casse rien.
import type { Map as CarteMapLibre } from "maplibre-gl";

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
  encre: string; // contour de la commune, anneau de sélection
}

export type NomTheme = "vif" | "nuit" | "contraste";

export const themes: Record<NomTheme, ThemeCarte> = {
  // Clair et coloré : verts francs, eau bleue, axes jaune et orange, quartiers légèrement bleutés.
  vif: {
    nom: "vif", libelle: "Plan vif", sombre: false,
    fond: "#eef3ef", residentiel: "#e6ecef", parc: "#b6e2a1", bois: "#93cf7f", sport: "#9fdab0", cimetiere: "#c9e2c0", hopital: "#fbd3da", ecole: "#fde9b5", eau: "#76c3f5", sable: "#f8e7b5",
    batiment: "#dbe2e8", batimentBord: "#cdd5dd", batiment3d: "#dfe6ec",
    rue: "#ffffff", rueBord: "#d2dae1", secondaire: "#fff1a8", principale: "#ffd15c", principaleBord: "#e9b443", autoroute: "#ff9a5a", autorouteBord: "#e57c3d", rail: "#b9c1cb",
    texte: "#24282f", texteHalo: "#ffffff", texteRue: "#525a66", texteEau: "#1f6aa6", encre: "#1c1c24",
  },
  // Sombre façon conduite de nuit : les épingles et l'itinéraire ressortent.
  nuit: {
    nom: "nuit", libelle: "Nuit", sombre: true,
    fond: "#191c23", residentiel: "#1e222a", parc: "#1d3b2b", bois: "#1a3a28", sport: "#1f3d33", cimetiere: "#1f3328", hopital: "#3b2430", ecole: "#3a3324", eau: "#16395a", sable: "#3a3526",
    batiment: "#262a33", batimentBord: "#2e333d", batiment3d: "#2c313b",
    rue: "#333945", rueBord: "#191c23", secondaire: "#454d5c", principale: "#7a6531", principaleBord: "#191c23", autoroute: "#a9592c", autorouteBord: "#191c23", rail: "#3d4350",
    texte: "#e3e6eb", texteHalo: "#191c23", texteRue: "#9ba3b0", texteEau: "#6fb2e8", encre: "#ffffff",
  },
  // Blanc net et contrasté, accents de la DA (corail sur les autoroutes).
  contraste: {
    nom: "contraste", libelle: "Contraste", sombre: false,
    fond: "#ffffff", residentiel: "#f3f5f9", parc: "#c5ecb0", bois: "#a7dd92", sport: "#b4e6c4", cimetiere: "#d6ebcf", hopital: "#ffd9df", ecole: "#fff0c6", eau: "#92d3ff", sable: "#fbefc8",
    batiment: "#e8ecf2", batimentBord: "#dbe0e8", batiment3d: "#e9edf3",
    rue: "#ffffff", rueBord: "#dde2ea", secondaire: "#fff4bf", principale: "#ffcc47", principaleBord: "#e6ae2a", autoroute: "#ff7a59", autorouteBord: "#e55f3f", rail: "#c4cad3",
    texte: "#1c1c24", texteHalo: "#ffffff", texteRue: "#4d5562", texteEau: "#1b6cb0", encre: "#1c1c24",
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

export function peindreTheme(c: CarteMapLibre, t: ThemeCarte) {
  const peindre = (id: string, prop: string, valeur: unknown) => {
    if (c.getLayer(id)) c.setPaintProperty(id, prop as never, valeur as never);
  };
  const masquer = (id: string) => c.getLayer(id) && c.setLayoutProperty(id, "visibility", "none");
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
  for (const [id, couleur] of surfaces) {
    peindre(id, "fill-color", couleur);
    peindre(id, "fill-opacity", 1);
  }
  peindre("park_outline", "line-color", t.bois);
  peindre("park_outline", "line-opacity", 0.4);
  peindre("building", "fill-outline-color", t.batimentBord);
  peindre("building-3d", "fill-extrusion-color", t.batiment3d);
  for (const id of ["waterway_river", "waterway_other", "waterway_tunnel", "waterway"]) peindre(id, "line-color", t.eau);
  for (const l of c.getStyle().layers ?? []) {
    if (l.type === "line") {
      const couleur = couleurDe(l.id, t);
      if (couleur) peindre(l.id, "line-color", couleur);
    }
    if (l.type === "line" && /^boundary/.test(l.id)) peindre(l.id, "line-color", t.texteRue);
    if (l.type === "symbol") {
      const eau = /water/.test(l.id);
      const rue = /highway-name|road_/.test(l.id);
      if (/shield|one_way|poi_transit|airport/.test(l.id)) continue;
      peindre(l.id, "text-color", eau ? t.texteEau : rue ? t.texteRue : t.texte);
      peindre(l.id, "text-halo-color", t.texteHalo);
      peindre(l.id, "text-halo-width", 1.4);
    }
  }
}
