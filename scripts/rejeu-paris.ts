// npx tsx scripts/rejeu-paris.ts : rejoue une semaine de vraies demandes « Dans Ma Rue » (Ville de Paris, ODbL).
// Semaine et règles fixées AVANT de voir le résultat. Tous les arrondissements sont gardés, bons ou mauvais.
import { writeFileSync } from "node:fs";
import path from "node:path";
import type { CodeCategorie } from "../src/domaine/categories";
import { rejouer, type DemandeRejouee } from "../src/domaine/rejeu";

const SOURCE = "https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/dans-ma-rue/exports/json";
const SEMAINE = { du: "2026-09-07", au: "2026-09-13" };
interface Ligne { numero: number; type: string; soustype: string; arrondissement: number; datedecl: string; geo_point_2d: { lon: number; lat: number } | null }

/** La gravité n'existe pas dans les données de Paris : ESTIMATION de l'équipe d'après le type de problème. */
const parType: Record<string, [CodeCategorie, number]> = {
  "Objets abandonnés": ["dechets", 2],
  "Propreté": ["dechets", 2],
  "Graffitis, tags, affiches et autocollants": ["tags", 1],
  "Mobiliers urbains": ["mobilier", 2],
  "Voirie et espace public": ["voirie", 3],
  "Éclairage / Électricité": ["eclairage", 2],
  "Arbres, végétaux et animaux": ["espaces_verts", 2],
  Eau: ["eau_reseaux", 3],
};
const DANGER = /affaissement, trou|revêtement manquant|arbre dangereux|trappe au sol|câble|fil(s)? (électrique|dénudé)/i;
/** Lignes internes aux services (« [] », « réservé »), et sujets qui ne sont pas des réparations. */
const EXCLU = /\[|réservé|patrouille|renfort|personnes à la rue/i;

async function principal() {
  const url = new URL(SOURCE);
  url.searchParams.set("select", "numero,type,soustype,arrondissement,datedecl,geo_point_2d");
  url.searchParams.set("where", `datedecl>=date'${SEMAINE.du}' and datedecl<=date'${SEMAINE.au}'`);
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Paris Data : ${r.status}`);
  const lignes = (await r.json()) as Ligne[];
  const gardees = lignes.filter((l) => parType[l.type] && l.geo_point_2d && l.soustype && l.arrondissement >= 1 && l.arrondissement <= 20 && !EXCLU.test(l.soustype)).sort((a, b) => a.datedecl.localeCompare(b.datedecl) || a.numero - b.numero);
  const groupes = new Map<number, DemandeRejouee[]>();
  for (const l of gardees) {
    const [categorie, gravite] = parType[l.type];
    const d = { position: [l.geo_point_2d!.lon, l.geo_point_2d!.lat] as [number, number], categorie, type: l.soustype, gravite: DANGER.test(l.soustype) ? 4 : gravite, date: l.datedecl };
    groupes.set(l.arrondissement, [...(groupes.get(l.arrondissement) ?? []), d]);
  }
  const zones = [...groupes].sort(([a], [b]) => a - b).map(([arrondissement, d]) => ({ arrondissement, ...rejouer(d) }));
  const sortie = { source: "Ville de Paris, Dans Ma Rue", licence: "ODbL", url: "https://opendata.paris.fr/explore/dataset/dans-ma-rue/", ...SEMAINE, telechargees: lignes.length, rejouees: gardees.length, calculeLe: new Date().toISOString().slice(0, 10), zones };
  writeFileSync(path.join(__dirname, "../src/donnees/rejeu-paris.json"), JSON.stringify(sortie, null, 1) + "\n");
  console.table(zones);
  console.log(lignes.length, "téléchargées,", gardees.length, "rejouées");
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
