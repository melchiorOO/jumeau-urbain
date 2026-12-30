// Optimisation des tournées, calcul pur.
// 1. Ordre des arrêts d'un agent : programmation dynamique (Held-Karp), le meilleur ordre possible est garanti.
// 2. Partage entre agents : recherche locale itérée, très bonne solution sans garantie d'être la meilleure.
import { reglagesTournee } from "../config/reglages";
import { generateur } from "./alea";
import type { ModeDistribution, Destinataire } from "./distribution";
import type { MatriceDistances } from "./graphe";

type Durees = Pick<MatriceDistances, "duree">;
/** Au-delà, l'ordre exact coûte trop de calcul (2^n) : on passe à l'amélioration pas à pas. */
const EXACT_MAX = 10;
const EPS = 1e-6;

/** Coût d'un ordre, en minutes : conduite (retour compris) + poids × attente de chaque danger élevé. 0 = dépôt. */
export function coutOrdre(ordre: number[], m: Durees, services: number[], dangers: boolean[], poids: number): number {
  let conduite = 0, attente = 0, horloge = 0, prec = 0;
  for (const k of ordre) {
    const d = m.duree(prec, k);
    conduite += d;
    horloge += d;
    if (dangers[k]) attente += horloge;
    horloge += services[k];
    prec = k;
  }
  return conduite + (ordre.length ? m.duree(prec, 0) : 0) + poids * attente;
}

/** Meilleur ordre des arrêts `ks` (indices dans la matrice), en partant du dépôt et en y revenant. */
export function meilleurOrdre(ks: number[], m: Durees, services: number[], dangers: boolean[], poids: number): number[] {
  const arrets = [...ks].sort((a, b) => a - b); // départage stable
  return arrets.length <= EXACT_MAX ? ordreExact(arrets, m, services, dangers, poids) : ordreApproche(ks, m, services, dangers, poids);
}

/**
 * Held-Karp. État : ensemble des arrêts faits + dernier arrêt. Chaque minute dépensée retarde les dangers
 * pas encore faits : leur nombre ne dépend que de l'ensemble, donc le coût reste additif et l'optimum exact.
 */
function ordreExact(a: number[], m: Durees, services: number[], dangers: boolean[], poids: number): number[] {
  const n = a.length;
  if (n < 2) return a;
  const plein = (1 << n) - 1;
  const cout = new Float64Array((plein + 1) * n).fill(Infinity);
  const avant = new Int8Array((plein + 1) * n).fill(-1);
  const attendent = (fait: number) => a.reduce((s, k, i) => s + (dangers[k] && !(fait & (1 << i)) ? 1 : 0), 0);
  for (let i = 0; i < n; i++) cout[(1 << i) * n + i] = m.duree(0, a[i]) * (1 + poids * attendent(0));
  for (let fait = 1; fait < plein; fait++) {
    const retard = poids * attendent(fait);
    for (let i = 0; i < n; i++) {
      const c = cout[fait * n + i];
      if (c === Infinity) continue;
      for (let j = 0; j < n; j++) {
        if (fait & (1 << j)) continue;
        const suivant = (fait | (1 << j)) * n + j;
        const nc = c + services[a[i]] * retard + m.duree(a[i], a[j]) * (1 + retard);
        if (nc < cout[suivant] - EPS) {
          cout[suivant] = nc;
          avant[suivant] = i;
        }
      }
    }
  }
  let dernier = 0;
  const total = (i: number) => cout[plein * n + i] + m.duree(a[i], 0);
  for (let i = 1; i < n; i++) if (total(i) < total(dernier) - EPS) dernier = i;
  const ordre: number[] = [];
  for (let fait = plein, i = dernier; i >= 0; ) {
    ordre.unshift(a[i]);
    const p = avant[fait * n + i];
    fait &= ~(1 << i);
    i = p;
  }
  return ordre;
}

/** Plus de 10 arrêts : inversions de morceaux (2-opt) et déplacements d'un arrêt, tant que le coût baisse. */
function ordreApproche(depart: number[], m: Durees, services: number[], dangers: boolean[], poids: number): number[] {
  let cur = [...depart];
  let c = coutOrdre(cur, m, services, dangers, poids);
  for (let mieux = true, tours = 0; mieux && tours < 100; tours++) {
    mieux = false;
    for (let i = 0; i < cur.length; i++)
      for (let j = 0; j < cur.length; j++) {
        if (i === j) continue;
        const sans = cur.filter((_, x) => x !== i);
        const essais = [[...sans.slice(0, j), cur[i], ...sans.slice(j)]];
        if (i < j) essais.push([...cur.slice(0, i), ...cur.slice(i, j + 1).reverse(), ...cur.slice(j + 1)]);
        for (const essai of essais) {
          const ce = coutOrdre(essai, m, services, dangers, poids);
          if (ce < c - EPS) {
            cur = essai;
            c = ce;
            mieux = true;
          }
        }
      }
  }
  return cur;
}

export interface AgentOptimise extends Destinataire { dureeMin: number }

/**
 * Partage entre agents : part de la répartition par priorité, puis échange ou déplace des arrêts tant que le coût total
 * baisse, avec quelques secousses pour sortir des impasses. L'équilibre du départ est gardé (un arrêt ne va que vers
 * un agent moins chargé) et, en mode « métier », chacun reste dans son service.
 * Graine fixe : mêmes incidents, mêmes tournées.
 */
export function optimiserPartage(
  parts: number[][],
  agents: AgentOptimise[],
  categories: string[],
  mode: ModeDistribution,
  m: Durees,
  services: number[],
  dangers: boolean[],
  secousses = 30,
): number[][] {
  const memo = new Map<string, number>();
  const cout = (part: number[], a: number) => {
    if (!part.length) return 0;
    const ks = [...part].sort((x, y) => x - y);
    const cle = `${agents[a].dureeMin}|${ks}`;
    let c = memo.get(cle);
    if (c === undefined) {
      const ordre = meilleurOrdre(ks, m, services, dangers, reglagesTournee.poidsAttenteDanger);
      const temps = (o: number[]) => coutOrdre(o, m, services, dangers, 0) + ks.reduce((s, k) => s + services[k], 0);
      // Dépasser la durée de l'agent ferait perdre un arrêt : très cher, jamais intéressant.
      const depassement = Math.max(0, temps(ordre) - agents[a].dureeMin);
      const reel = depassement ? Math.max(0, temps(meilleurOrdre(ks, m, services, dangers, 0)) - agents[a].dureeMin) : 0;
      c = coutOrdre(ordre, m, services, dangers, reglagesTournee.poidsAttenteDanger) + 1000 * reel;
      memo.set(cle, c);
    }
    return c;
  };
  const peut = (k: number, a: number) => mode === "equilibre" || agents[a].services.includes(categories[k]);
  const total = (p: number[][]) => p.reduce((s, part, a) => s + cout(part, a), 0);

  /** Tous les mouvements permis entre deux agents : échanger deux arrêts, ou en donner un au moins chargé. */
  function* mouvements(p: number[][]): Generator<[number, number, number[], number[]]> {
    for (let a = 0; a < p.length; a++)
      for (let b = 0; b < p.length; b++) {
        if (a === b) continue;
        for (const x of p[a]) {
          if (!peut(x, b)) continue;
          const sansX = p[a].filter((k) => k !== x);
          if (p[b].length < p[a].length) yield [a, b, sansX, [...p[b], x]];
          if (a < b) for (const y of p[b]) if (peut(y, a)) yield [a, b, [...sansX, y], [...p[b].filter((k) => k !== y), x]];
        }
      }
  }
  const descendre = (depart: number[][]) => {
    const p = depart.map((x) => [...x]);
    for (let mieux = true; mieux; ) {
      mieux = false;
      for (const [a, b, na, nb] of mouvements(p)) {
        if (cout(na, a) + cout(nb, b) >= cout(p[a], a) + cout(p[b], b) - EPS) continue;
        p[a] = na;
        p[b] = nb;
        mieux = true;
        break;
      }
    }
    return p;
  };

  let meilleur = descendre(parts);
  const hasard = generateur(2027);
  for (let i = 0; i < secousses; i++) {
    let essai = meilleur;
    for (let j = 0; j < 3; j++) {
      const possibles = [...mouvements(essai)];
      if (!possibles.length) return meilleur;
      const [a, b, na, nb] = hasard.choix(possibles);
      essai = essai.map((x, k) => (k === a ? na : k === b ? nb : x));
    }
    essai = descendre(essai);
    if (total(essai) < total(meilleur) - EPS) meilleur = essai;
  }
  return meilleur;
}
