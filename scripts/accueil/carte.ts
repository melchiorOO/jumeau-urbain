// Dessine le plan de la page d'accueil à partir des vraies rues du fichier ville (données OpenStreetMap, ODbL).
// Relancer après un changement de ville : npx tsx scripts/accueil/carte.ts
// Produit public/accueil/plan-aix.svg et plan-aix-nuit.svg (les rues, aux couleurs de la carte « crème », et de la carte « nuit » sur l'encre MiCiud) et src/app/accueil/plan.ts (le tracé d'exemple et ses arrêts).
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Graphe, matriceDistances } from "../../src/domaine/graphe";
import type { Troncon } from "../../src/domaine/fichier-ville";
import type { Position } from "../../src/domaine/geo";
import { themes } from "../../src/composants/carte/themes";

const RACINE = path.resolve(__dirname, "..", "..");
const LARGEUR = 1600, HAUTEUR = 1000;
const CENTRE: Position = [5.4425, 43.5285];
const METRES = 3000; // largeur du plan sur le terrain
const echelle = LARGEUR / METRES;
const parLat = 111_320 * echelle, parLon = parLat * Math.cos((CENTRE[1] * Math.PI) / 180);
const projeter = ([lon, lat]: Position): Position => [LARGEUR / 2 + (lon - CENTRE[0]) * parLon, HAUTEUR / 2 - (lat - CENTRE[1]) * parLat];
const dedans = ([x, y]: Position) => x > -40 && x < LARGEUR + 40 && y > -40 && y < HAUTEUR + 40;

/** Retire les points trop proches du précédent : le fichier reste léger, l'œil ne voit pas la différence. */
function alleger(points: Position[], pas: number): Position[] {
  const r = [points[0]];
  for (const p of points.slice(1, -1)) if (Math.hypot(p[0] - r.at(-1)![0], p[1] - r.at(-1)![1]) >= pas) r.push(p);
  return points.length > 1 ? [...r, points.at(-1)!] : r;
}
const enTrace = (points: Position[]) => "M" + points.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join("L");

const { features } = JSON.parse(readFileSync(path.join(RACINE, "villes/aix-en-provence/troncons.geojson"), "utf8")) as { features: Troncon[] };

const rangs = [
  { voies: ["motorway", "trunk", "primary", "motorway_link", "trunk_link", "primary_link"], largeur: 11, teinte: "principale" as const },
  { voies: ["secondary", "secondary_link", "tertiary", "tertiary_link"], largeur: 8, teinte: "secondaire" as const },
  { voies: ["residential", "living_street", "unclassified"], largeur: 5, teinte: "rue" as const },
  { voies: ["pedestrian"], largeur: 3, teinte: "rue" as const },
];
const traces = rangs.map(({ voies, largeur, teinte }) => ({
  largeur,
  teinte,
  d: features
    .filter((t) => voies.includes(t.properties.categorie_voie))
    .map((t) => (t.geometry.coordinates as Position[]).map(projeter))
    .filter((l) => l.some(dedans))
    .map((l) => enTrace(alleger(l, 6)))
    .join(""),
}));
for (const { theme, contour, fichier } of [
  { theme: themes.creme, contour: "#d9d0dd", fichier: "plan-aix.svg" },
  { theme: { ...themes.nuit, fond: "#261c52" }, contour: "#1d1542", fichier: "plan-aix-nuit.svg" },
]) {
  const couche = (plus: number, bord?: string) => [...traces].reverse().map((t) => `<path stroke="${bord ?? theme[t.teinte]}" stroke-width="${t.largeur + plus}" d="${t.d}"/>`).join("");
  // Un seul contour sous toutes les rues, puis les rues : les carrefours restent ouverts.
  writeFileSync(
    path.join(RACINE, "public/accueil", fichier),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LARGEUR} ${HAUTEUR}"><!-- Rues : (c) les contributeurs d'OpenStreetMap, ODbL --><rect width="100%" height="100%" fill="${theme.fond}"/><g fill="none" stroke-linecap="round" stroke-linejoin="round">${couche(2, contour)}${couche(0)}</g></svg>\n`,
  );
}

// Tournée d'exemple : quatre arrêts fictifs reliés par les vraies rues, avec le calcul de trajet de l'application.
const graphe = new Graphe(
  features.map(({ properties: t, geometry }) => ({ id: t.id, de: t.de, a: t.a, sens_unique: t.sens_unique, longueur_m: t.longueur_m, categorie: t.categorie_voie, limite_kmh: t.vitesse_max_kmh, acces_restreint: t.acces_restreint, coords: geometry.coordinates as Position[] })),
);
const arrets: { categorie: string; p: Position }[] = [
  { categorie: "voirie", p: [5.4405, 43.5335] },
  { categorie: "eclairage", p: [5.4488, 43.5338] },
  { categorie: "dechets", p: [5.4537, 43.5283] },
  { categorie: "espaces_verts", p: [5.4505, 43.5250] },
];
const places = arrets.map((a) => graphe.accesProche(a.p)!.point);
const matrice = matriceDistances(places, graphe);
const chemin = places.slice(1).flatMap((_, i) => {
  if (matrice.approximatif(i, i + 1)) throw new Error(`Pas de trajet entre les arrêts ${i + 1} et ${i + 2}`);
  return matrice.trace(i, i + 1);
});
const reperes = places.map((p, i) => { const [x, y] = projeter(p); return { categorie: arrets[i].categorie, x: Math.round(x), y: Math.round(y) }; });
writeFileSync(
  path.join(RACINE, "src/app/accueil/plan.ts"),
  `// Fichier produit par scripts/accueil/carte.ts : ne pas modifier à la main.
export const TAILLE_PLAN = { largeur: ${LARGEUR}, hauteur: ${HAUTEUR} };
/** Arrêts fictifs, posés sur de vraies rues. */
export const ARRETS = ${JSON.stringify(reperes)};
export const TRAJET = "${enTrace(alleger(chemin.map(projeter), 4))}";
`,
);
console.log("Plan de l'accueil dessiné.");
