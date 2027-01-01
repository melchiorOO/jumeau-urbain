// Place une demande écrite (« 12 av. Victor Hugo ») dans les rues de la ville, sans service extérieur. Calcul pur.
import { normaliser } from "./categories";
import { longueurLigneM, pointSurLigne, type Position } from "./geo";

export interface Rue { nom: string; lignes: Position[][] }
export interface Lieu { position: Position; rue: string }
export type IndexRues = Map<string, Rue>;

const abreviations: Record<string, string> = { av: "avenue", ave: "avenue", bd: "boulevard", bld: "boulevard", blvd: "boulevard", pl: "place", ch: "chemin", che: "chemin", rte: "route", imp: "impasse", all: "allee", crs: "cours", r: "rue", st: "saint", ste: "sainte" };
/** HYPOTHÈSE : sans cadastre, un numéro avance de 5 m dans la rue. Deux adresses différentes ne se confondent donc pas. */
const METRES_PAR_NUMERO = 5;

const developper = (s: string) => normaliser(s).split(" ").map((m) => abreviations[m] ?? m).join(" ");

export function indexerRues(troncons: { nom: string | null; coords: Position[] }[]): IndexRues {
  const index: IndexRues = new Map();
  for (const t of troncons) {
    if (!t.nom) continue;
    const cle = developper(t.nom);
    if (!cle.includes(" ")) continue; // un seul mot (« Mairie ») se retrouve dans trop de phrases
    const rue = index.get(cle);
    index.set(cle, { nom: rue?.nom ?? t.nom, lignes: [...(rue?.lignes ?? []), t.coords] });
  }
  for (const [cle, rue] of index) {
    // Morceaux rangés dans le sens de la plus grande étendue : assez pour avancer le long de la rue.
    const points = rue.lignes.flat();
    const etendue = (k: 0 | 1) => Math.max(...points.map((p) => p[k])) - Math.min(...points.map((p) => p[k]));
    const axe = etendue(0) >= etendue(1) ? 0 : 1;
    index.set(cle, { ...rue, lignes: rue.lignes.map((l) => (l[0][axe] <= l[l.length - 1][axe] ? l : [...l].reverse())).sort((a, b) => a[0][axe] - b[0][axe]) });
  }
  return index;
}

/** La rue au nom le plus long trouvée dans le texte ; null si aucune. */
export function localiser(texte: string, index: IndexRues): Lieu | null {
  const t = ` ${developper(texte)} `;
  let cle = "";
  for (const nom of index.keys()) if (nom.length > cle.length && t.includes(` ${nom} `)) cle = nom;
  if (!cle) return null;
  const rue = index.get(cle)!;
  const longueurs = rue.lignes.map(longueurLigneM);
  const total = longueurs.reduce((a, b) => a + b, 0);
  const numero = t.slice(0, t.indexOf(` ${cle} `)).match(/(\d{1,4})(?: (?:bis|ter|quater|[a-d]))?$/);
  let reste = numero ? Math.min(total, Number(numero[1]) * METRES_PAR_NUMERO) : total / 2;
  let k = 0;
  while (k < longueurs.length - 1 && reste > longueurs[k]) reste -= longueurs[k++];
  return { rue: rue.nom, position: pointSurLigne(rue.lignes[k], longueurs[k] ? reste / longueurs[k] : 0) };
}
