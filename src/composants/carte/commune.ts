// La carte ne montre que la commune : tout ce qui est en dehors est recouvert, noms de lieux compris.
// Une seule fonction pour les trois cartes (mairie et agent, position de l'habitant, conduite).
import type { FilterSpecification, StyleSpecification, SymbolLayerSpecification } from "maplibre-gl";
import { elargir } from "./maplibre";
import { peindreStyle, type ThemeCarte } from "./themes";
import type { Position } from "@/domaine/geo";

type Emprise = [number, number, number, number];
export type Commune = GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon>;

let promesse: Promise<Commune | null> | null = null;
/** Contour officiel (geo.api.gouv.fr, dans le fichier ville). null si le serveur ne répond pas : carte sans masque. */
export function chargerCommune(): Promise<Commune | null> {
  promesse ??= fetch("/api/ville/contour")
    .then((r) => (r.ok ? (r.json() as Promise<Commune>) : null))
    .catch(() => null)
    .then((c) => {
      if (!c) promesse = null; // on réessaiera à la prochaine carte
      return c;
    });
  return promesse;
}

const polygones = (c: Commune): Position[][][] => (c.geometry.type === "Polygon" ? [c.geometry.coordinates] : c.geometry.coordinates) as Position[][][];

function empriseDe(c: Commune): Emprise {
  const pts = polygones(c).flatMap((p) => p[0]);
  const lons = pts.map((p) => p[0]), lats = pts.map((p) => p[1]);
  return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
}

/** De quoi voir la commune entière sur un écran large, sans partir ailleurs. */
const MARGE_KM = 9;
export function limitesCarte(c: Commune | null): { maxBounds?: Emprise; minZoom?: number } {
  return c ? { maxBounds: elargir(empriseDe(c), MARGE_KM), minZoom: 10 } : {};
}

/** Un grand rectangle percé de la forme de la commune. */
function masque(c: Commune): GeoJSON.Feature<GeoJSON.Polygon> {
  const [o, s, e, n] = elargir(empriseDe(c), 200);
  const trous = polygones(c).map((p) => p[0]);
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[o, s], [e, s], [e, n], [o, n], [o, s]], ...trous] } };
}

/**
 * Contour allégé pour trier les noms de lieux : chaque nom de chaque tuile est comparé au polygone,
 * et les milliers de points du contour officiel bloquaient le chargement des tuiles.
 */
const POINTS_TRI = 120;
function contourLeger(c: Commune): GeoJSON.MultiPolygon {
  const alleger = (anneau: Position[]) => {
    const pas = Math.max(1, Math.ceil(anneau.length / POINTS_TRI));
    return [...anneau.slice(0, -1).filter((_, i) => i % pas === 0), anneau[0]];
  };
  return { type: "MultiPolygon", coordinates: polygones(c).map((p) => [alleger(p[0])]) };
}

/** Le fond aux couleurs du thème, puis le masque et le bord de la commune, sous les couches de données. */
export function habillerFond(fond: StyleSpecification, theme: ThemeCarte, commune: Commune | null): StyleSpecification {
  const style = peindreStyle(fond, theme);
  if (!commune) return style;
  // Les noms des villes voisines débordent sur la commune : on ne garde que ceux dont le point est dedans.
  const dedans = ["within", contourLeger(commune)];
  const layers = style.layers.map((l) => (l.type === "symbol" && l.id.startsWith("label_") ? ({ ...l, filter: (l.filter ? ["all", l.filter, dedans] : dedans) as FilterSpecification } satisfies SymbolLayerSpecification) : l));
  return {
    ...style,
    sources: { ...style.sources, "hors-commune": { type: "geojson", data: masque(commune) }, contour: { type: "geojson", data: commune } },
    layers: [
      ...layers,
      { id: "hors-commune", type: "fill", source: "hors-commune", paint: { "fill-color": theme.hors, "fill-antialias": false } },
      { id: "contour-halo", type: "line", source: "contour", layout: { "line-join": "round" }, paint: { "line-color": theme.encre, "line-opacity": 0.12, "line-width": 9, "line-blur": 6 } },
      { id: "contour", type: "line", source: "contour", layout: { "line-join": "round" }, paint: { "line-color": theme.encre, "line-width": 2 } },
    ],
  };
}
