// Réseau des tronçons : chemin le plus RAPIDE (Dijkstra, coût en secondes), sens uniques compris (section 7.2).
// Repli explicite : distance à vol d'oiseau × 1,3 quand deux points ne sont pas reliés.
import { reglagesTournee, vitessesParVoie } from "../config/reglages";
import { distanceM, distancePointLigneM, type Position } from "./geo";

export interface TronconGraphe {
  id: string;
  de: string;
  a: string;
  sens_unique: 0 | 1 | -1;
  longueur_m: number;
  coords: Position[];
  categorie?: string; // type de voie ; absent : vitesse moyenne en ville
}

interface Arc {
  vers: string;
  longueur: number;
  duree: number; // secondes
  troncon: number; // index dans la liste des tronçons
  inverse: boolean;
}

/** Un pas de Dijkstra : `duree` (secondes) est le coût minimisé, `distance` (mètres) l'accompagne. */
export interface Etape {
  duree: number;
  distance: number;
  precedent: { noeud: string; arc: Arc } | null;
}

export class Graphe {
  readonly noeuds = new Map<string, Position>();
  private arcs = new Map<string, Arc[]>();
  private grille = new Map<string, string[]>(); // index spatial des nœuds, cases d'environ 200 m
  private grilleTroncons = new Map<string, number[]>();
  private principaux = new Set<string>(); // nœuds d'où l'on peut aller partout et revenir
  constructor(readonly troncons: TronconGraphe[]) {
    troncons.forEach((t, i) => {
      const debut = t.coords[0];
      const fin = t.coords[t.coords.length - 1];
      this.ajouterNoeud(t.de, debut);
      this.ajouterNoeud(t.a, fin);
      if (t.sens_unique !== -1) this.ajouterArc(t.de, { vers: t.a, longueur: t.longueur_m, duree: 0, troncon: i, inverse: false });
      if (t.sens_unique !== 1) this.ajouterArc(t.a, { vers: t.de, longueur: t.longueur_m, duree: 0, troncon: i, inverse: true });
      const cases = new Set(t.coords.map((c) => this.cle(c)));
      for (const k of cases) {
        const l = this.grilleTroncons.get(k) ?? [];
        l.push(i);
        this.grilleTroncons.set(k, l);
      }
    });
    this.principaux = this.composantePrincipale();
    this.reglerVitesses(vitessesParVoie);
  }

  /** Change les vitesses (km/h par type de voie) : les durées de tout le réseau suivent. */
  reglerVitesses(kmh: Record<string, number>) {
    for (const arcs of this.arcs.values())
      for (const a of arcs) a.duree = a.longueur / ((kmh[this.troncons[a.troncon].categorie ?? ""] ?? reglagesTournee.vitesseMoyenneKmh) / 3.6);
  }

  /**
   * Plus grand ensemble de nœuds tous reliés entre eux dans les deux sens (algorithme de Kosaraju).
   * Les bouts de rue isolés (carte incomplète, bord de zone) en sont exclus : y accrocher un arrêt le rendrait inaccessible.
   */
  private composantePrincipale(): Set<string> {
    const inverse = new Map<string, string[]>();
    for (const [de, arcs] of this.arcs) for (const a of arcs) (inverse.get(a.vers) ?? inverse.set(a.vers, []).get(a.vers)!).push(de);
    const vus = new Set<string>();
    const ordre: string[] = [];
    for (const depart of this.noeuds.keys()) {
      if (vus.has(depart)) continue;
      vus.add(depart);
      const pile: [string, number][] = [[depart, 0]];
      while (pile.length) {
        const haut = pile[pile.length - 1];
        const arc = this.arcs.get(haut[0])?.[haut[1]++];
        if (!arc) ordre.push(pile.pop()![0]);
        else if (!vus.has(arc.vers)) {
          vus.add(arc.vers);
          pile.push([arc.vers, 0]);
        }
      }
    }
    const pris = new Set<string>();
    let meilleure: string[] = [];
    for (const depart of ordre.reverse()) {
      if (pris.has(depart)) continue;
      pris.add(depart);
      const groupe = [depart];
      for (let i = 0; i < groupe.length; i++)
        for (const n of inverse.get(groupe[i]) ?? [])
          if (!pris.has(n)) {
            pris.add(n);
            groupe.push(n);
          }
      if (groupe.length > meilleure.length) meilleure = groupe;
    }
    return new Set(meilleure);
  }
  private cle(p: Position) {
    return `${Math.floor(p[0] / 0.0025)}:${Math.floor(p[1] / 0.0018)}`;
  }
  private ajouterNoeud(id: string, p: Position) {
    if (this.noeuds.has(id)) return;
    this.noeuds.set(id, p);
    const k = this.cle(p);
    const l = this.grille.get(k) ?? [];
    l.push(id);
    this.grille.set(k, l);
  }
  private ajouterArc(de: string, arc: Arc) {
    const l = this.arcs.get(de) ?? [];
    l.push(arc);
    this.arcs.set(de, l);
  }
  private voisinsGrille<T>(g: Map<string, T[]>, p: Position, anneaux: number): T[] {
    const [x, y] = this.cle(p).split(":").map(Number);
    const res: T[] = [];
    for (let dx = -anneaux; dx <= anneaux; dx++) for (let dy = -anneaux; dy <= anneaux; dy++) res.push(...(g.get(`${x + dx}:${y + dy}`) ?? []));
    return res;
  }

  /** Nœud accessible du réseau le plus proche d'un point, avec la distance d'accès à pied ou en véhicule. */
  noeudProche(p: Position): { id: string; distance: number } | null {
    for (const anneaux of [1, 3, 8]) {
      let best: { id: string; distance: number } | null = null;
      for (const id of this.voisinsGrille(this.grille, p, anneaux)) {
        if (!this.principaux.has(id)) continue;
        const d = distanceM(p, this.noeuds.get(id)!);
        if (!best || d < best.distance) best = { id, distance: d };
      }
      if (best) return best;
    }
    return null;
  }

  /** Tronçon le plus proche d'un point (rattachement d'un incident). */
  tronconProche(p: Position, rayonMaxM = 150): { index: number; distance: number } | null {
    let best: { index: number; distance: number } | null = null;
    for (const i of new Set(this.voisinsGrille(this.grilleTroncons, p, 1))) {
      const d = distancePointLigneM(p, this.troncons[i].coords);
      if (!best || d < best.distance) best = { index: i, distance: d };
    }
    return best && best.distance <= rayonMaxM ? best : null;
  }

  /** Dijkstra depuis un nœud, limité aux nœuds cibles (arrêt anticipé quand tous sont trouvés). */
  dijkstra(source: string, cibles: Set<string>): Map<string, Etape> {
    const res = new Map<string, Etape>();
    res.set(source, { duree: 0, distance: 0, precedent: null });
    const tas = new TasMin();
    tas.ajouter(0, source);
    const fait = new Set<string>();
    let restantes = cibles.size;
    while (tas.taille > 0) {
      const [d, n] = tas.extraire();
      if (fait.has(n)) continue;
      fait.add(n);
      if (cibles.has(n) && --restantes === 0) break;
      for (const arc of this.arcs.get(n) ?? []) {
        const nd = d + arc.duree;
        const cur = res.get(arc.vers);
        if (!cur || nd < cur.duree) {
          res.set(arc.vers, { duree: nd, distance: res.get(n)!.distance + arc.longueur, precedent: { noeud: n, arc } });
          tas.ajouter(nd, arc.vers);
        }
      }
    }
    return res;
  }

  /** Géométrie du chemin entre deux nœuds, à partir du résultat de Dijkstra. */
  chemin(resultat: ReturnType<Graphe["dijkstra"]>, cible: string): Position[] {
    const morceaux: Position[][] = [];
    let cur = cible;
    while (true) {
      const r = resultat.get(cur);
      if (!r?.precedent) break;
      const t = this.troncons[r.precedent.arc.troncon];
      morceaux.unshift(r.precedent.arc.inverse ? [...t.coords].reverse() : t.coords);
      cur = r.precedent.noeud;
    }
    return morceaux.flat();
  }
}

/** Tas binaire minimal pour Dijkstra. */
class TasMin {
  private t: [number, string][] = [];
  get taille() {
    return this.t.length;
  }
  ajouter(p: number, v: string) {
    const t = this.t;
    t.push([p, v]);
    let i = t.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (t[parent][0] <= t[i][0]) break;
      [t[parent], t[i]] = [t[i], t[parent]];
      i = parent;
    }
  }
  extraire(): [number, string] {
    const t = this.t;
    const haut = t[0];
    const dernier = t.pop()!;
    if (t.length > 0) {
      t[0] = dernier;
      let i = 0;
      for (;;) {
        const g = 2 * i + 1, d = g + 1;
        let m = i;
        if (g < t.length && t[g][0] < t[m][0]) m = g;
        if (d < t.length && t[d][0] < t[m][0]) m = d;
        if (m === i) break;
        [t[m], t[i]] = [t[i], t[m]];
        i = m;
      }
    }
    return haut;
  }
}

export interface MatriceDistances {
  distance(i: number, j: number): number; // mètres
  duree(i: number, j: number): number; // minutes de conduite
  approximatif(i: number, j: number): boolean;
  trace(i: number, j: number): Position[];
}

/**
 * Matrice des distances et des durées entre des points, par le chemin le plus rapide du réseau.
 * Sans graphe ou sans chemin : vol d'oiseau × 1,3, signalé comme approximatif.
 */
export function matriceDistances(points: Position[], graphe: Graphe | null): MatriceDistances {
  const n = points.length;
  const d: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  const t: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  const minutes = (m: number) => m / ((reglagesTournee.vitesseMoyenneKmh * 1000) / 60);
  const approx: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));
  const traces = new Map<string, Position[]>();
  const repli = (i: number, j: number) => {
    d[i][j] = distanceM(points[i], points[j]) * reglagesTournee.coefficientVolOiseau;
    t[i][j] = minutes(d[i][j]);
    approx[i][j] = true;
    traces.set(`${i}:${j}`, [points[i], points[j]]);
  };
  const acces = points.map((p) => (graphe ? graphe.noeudProche(p) : null));
  const cibles = new Set(acces.filter(Boolean).map((a) => a!.id));
  for (let i = 0; i < n; i++) {
    const ai = acces[i];
    const res = graphe && ai ? graphe.dijkstra(ai.id, cibles) : null;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const aj = acces[j];
      const r = res && aj ? res.get(aj.id) : undefined;
      if (!r || !ai || !aj) {
        repli(i, j);
        continue;
      }
      d[i][j] = r.distance + ai.distance + aj.distance;
      t[i][j] = r.duree / 60 + minutes(ai.distance + aj.distance);
      traces.set(`${i}:${j}`, [points[i], ...graphe!.chemin(res!, aj.id), points[j]]);
    }
  }
  return {
    distance: (i, j) => d[i][j],
    duree: (i, j) => t[i][j],
    approximatif: (i, j) => approx[i][j],
    trace: (i, j) => traces.get(`${i}:${j}`) ?? [points[i], points[j]],
  };
}
