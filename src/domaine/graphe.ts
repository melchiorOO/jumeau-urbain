// Réseau des tronçons : chemin le plus RAPIDE (Dijkstra, coût en secondes), sens uniques compris (section 7.2).
// Repli explicite : distance à vol d'oiseau × 1,3 quand deux points ne sont pas reliés.
import { reglagesAcces, reglagesLimitation, reglagesRecalcul, reglagesTournee, vitessesParVoie } from "../config/reglages";
import { distanceM, distancePointLigneM, longueurLigneM, pointSurLigne, projeterSurLigne, type Position } from "./geo";
import { cap, ecartCap } from "./navigation";

export interface TronconGraphe {
  id: string;
  de: string;
  a: string;
  sens_unique: 0 | 1 | -1;
  longueur_m: number;
  coords: Position[];
  categorie?: string; // type de voie ; absent : vitesse moyenne en ville
  limite_kmh?: number; // limitation de vitesse connue
  acces_restreint?: boolean; // voie privée ou interdite aux véhicules : seulement si l'arrêt s'y trouve
}

/** Place exacte d'un point sur le réseau : un tronçon et une fraction de sa longueur (0 = début, 1 = fin). */
export interface Acces {
  troncon: number;
  f: number;
  point: Position;
  distance: number; // du point à la rue, en mètres
}

/** Une façon de quitter un accès, ou d'y arriver, par un bout de son tronçon. */
interface Bout {
  noeud: string;
  part: number; // fraction du tronçon à parcourir
  inverse: boolean; // parcouru de la fin vers le début
}

/** De combien une limitation connue accélère (route à 80) ou ralentit (zone 30) un type de voie. 1 : comme l'hypothèse. */
export function facteurLimitation(categorie: string | undefined, limiteKmh: number | undefined): number {
  const hypothese = vitessesParVoie[categorie ?? ""];
  if (!hypothese || !limiteKmh) return 1;
  const reference = reglagesLimitation.referenceKmh[categorie!] ?? reglagesLimitation.referenceVilleKmh;
  return limiteKmh >= reference ? limiteKmh / reference : Math.min(1, (reglagesLimitation.partUtile * limiteKmh) / hypothese);
}

interface Arc {
  vers: string;
  longueur: number;
  duree: number; // secondes
  cout: number; // ce que Dijkstra minimise : la durée, très alourdie sur une voie à accès restreint
  troncon: number; // index dans la liste des tronçons
  inverse: boolean;
}

/** Un pas de Dijkstra : `cout` est minimisé, `duree` (secondes) et `distance` (mètres) l'accompagnent. */
export interface Etape {
  cout: number;
  duree: number;
  distance: number;
  precedent: { noeud: string; arc: Arc } | null;
}

export class Graphe {
  readonly noeuds = new Map<string, Position>();
  private arcs = new Map<string, Arc[]>();
  private grilleTroncons = new Map<string, number[]>(); // index spatial des tronçons, cases d'environ 200 m
  private durees: number[] = []; // secondes pour parcourir chaque tronçon
  private principaux = new Set<string>(); // nœuds d'où l'on peut aller partout et revenir
  constructor(readonly troncons: TronconGraphe[]) {
    troncons.forEach((t, i) => {
      const debut = t.coords[0];
      const fin = t.coords[t.coords.length - 1];
      this.ajouterNoeud(t.de, debut);
      this.ajouterNoeud(t.a, fin);
      if (t.sens_unique !== -1) this.ajouterArc(t.de, { vers: t.a, longueur: t.longueur_m, duree: 0, cout: 0, troncon: i, inverse: false });
      if (t.sens_unique !== 1) this.ajouterArc(t.a, { vers: t.de, longueur: t.longueur_m, duree: 0, cout: 0, troncon: i, inverse: true });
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
    this.durees = this.troncons.map((t) => {
      if (t.acces_restreint) return t.longueur_m / (reglagesAcces.vitesseKmh / 3.6);
      const v = (kmh[t.categorie ?? ""] ?? reglagesTournee.vitesseMoyenneKmh) * facteurLimitation(t.categorie, t.limite_kmh);
      return t.longueur_m / (Math.min(v, t.limite_kmh ?? Infinity) / 3.6);
    });
    for (const arcs of this.arcs.values()) for (const a of arcs) {
      a.duree = this.durees[a.troncon];
      a.cout = a.duree * this.poids(a.troncon);
    }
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
    if (!this.noeuds.has(id)) this.noeuds.set(id, p);
  }
  private ajouterArc(de: string, arc: Arc) {
    const l = this.arcs.get(de) ?? [];
    l.push(arc);
    this.arcs.set(de, l);
  }
  private tronconsAutour(p: Position, anneaux: number): Set<number> {
    const [x, y] = this.cle(p).split(":").map(Number);
    const res = new Set<number>();
    for (let dx = -anneaux; dx <= anneaux; dx++) for (let dy = -anneaux; dy <= anneaux; dy++) for (const i of this.grilleTroncons.get(`${x + dx}:${y + dy}`) ?? []) res.add(i);
    return res;
  }

  /**
   * Place exacte d'un point dans la rue la plus proche, parmi celles d'où l'on peut aller partout.
   * `capVehicule` (degrés) : entre deux rues voisines, préfère celle qui va dans le sens de la marche.
   */
  accesProche(p: Position, capVehicule?: number): Acces | null {
    for (const anneaux of [1, 3, 8]) {
      let best: (Acces & { score: number }) | null = null;
      for (const i of this.tronconsAutour(p, anneaux)) {
        const t = this.troncons[i];
        if (!this.principaux.has(t.de) || !this.principaux.has(t.a)) continue;
        const { distanceM: distance, f, point, segment } = projeterSurLigne(p, t.coords);
        let score = distance;
        if (capVehicule !== undefined) {
          const e = Math.abs(ecartCap(capVehicule, cap(t.coords[segment], t.coords[segment + 1])));
          const angle = t.sens_unique === 1 ? e : t.sens_unique === -1 ? 180 - e : Math.min(e, 180 - e);
          score += (angle / 90) * reglagesRecalcul.ecartCapM;
        }
        if (!best || score < best.score) best = { troncon: i, f, point, distance, score };
      }
      if (best) return { troncon: best.troncon, f: best.f, point: best.point, distance: best.distance };
    }
    return null;
  }

  dureeTroncon(i: number): number {
    return this.durees[i];
  }
  /** Une voie privée ou interdite n'est jamais un raccourci : empruntée seulement s'il n'y a pas d'autre moyen d'arriver. */
  poids(i: number): number {
    return this.troncons[i].acces_restreint ? reglagesAcces.poids : 1;
  }
  /** Bouts par lesquels on peut quitter un accès, sens unique respecté. */
  sorties(a: Acces): Bout[] {
    const t = this.troncons[a.troncon];
    const res: Bout[] = [];
    if (t.sens_unique !== -1) res.push({ noeud: t.a, part: 1 - a.f, inverse: false });
    if (t.sens_unique !== 1) res.push({ noeud: t.de, part: a.f, inverse: true });
    return res;
  }
  /** Bouts par lesquels on peut arriver à un accès, sens unique respecté. */
  entrees(a: Acces): Bout[] {
    const t = this.troncons[a.troncon];
    const res: Bout[] = [];
    if (t.sens_unique !== -1) res.push({ noeud: t.de, part: a.f, inverse: false });
    if (t.sens_unique !== 1) res.push({ noeud: t.a, part: 1 - a.f, inverse: true });
    return res;
  }

  /** Tronçon le plus proche d'un point (rattachement d'un incident). */
  tronconProche(p: Position, rayonMaxM = 150): { index: number; distance: number } | null {
    let best: { index: number; distance: number } | null = null;
    for (const i of this.tronconsAutour(p, 1)) {
      const d = distancePointLigneM(p, this.troncons[i].coords);
      if (!best || d < best.distance) best = { index: i, distance: d };
    }
    return best && best.distance <= rayonMaxM ? best : null;
  }

  /** Dijkstra depuis un ou deux nœuds de départ, limité aux nœuds cibles (arrêt anticipé quand tous sont trouvés). */
  dijkstra(departs: { noeud: string; cout: number; duree: number; distance: number }[], cibles: Set<string>): Map<string, Etape> {
    const res = new Map<string, Etape>();
    const tas = new TasMin();
    for (const d of departs) {
      if (d.cout >= (res.get(d.noeud)?.cout ?? Infinity)) continue;
      res.set(d.noeud, { cout: d.cout, duree: d.duree, distance: d.distance, precedent: null });
      tas.ajouter(d.cout, d.noeud);
    }
    const fait = new Set<string>();
    let restantes = cibles.size;
    while (tas.taille > 0) {
      const [d, n] = tas.extraire();
      if (fait.has(n)) continue;
      fait.add(n);
      if (cibles.has(n) && --restantes === 0) break;
      for (const arc of this.arcs.get(n) ?? []) {
        const nc = d + arc.cout;
        const cur = res.get(arc.vers);
        if (!cur || nc < cur.cout) {
          const ici = res.get(n)!;
          res.set(arc.vers, { cout: nc, duree: ici.duree + arc.duree, distance: ici.distance + arc.longueur, precedent: { noeud: n, arc } });
          tas.ajouter(nc, arc.vers);
        }
      }
    }
    return res;
  }

  /** Géométrie du chemin jusqu'à un nœud, à partir du résultat de Dijkstra, et nœud d'où il part. */
  chemin(resultat: ReturnType<Graphe["dijkstra"]>, cible: string): { trace: Position[]; depart: string } {
    const morceaux: Position[][] = [];
    let cur = cible;
    while (true) {
      const r = resultat.get(cur);
      if (!r?.precedent) break;
      const t = this.troncons[r.precedent.arc.troncon];
      morceaux.push(r.precedent.arc.inverse ? [...t.coords].reverse() : t.coords);
      cur = r.precedent.noeud;
    }
    return { trace: morceaux.reverse().flat(), depart: cur };
  }
}

/** Morceau d'une ligne entre deux fractions de sa longueur ; à rebours si `a` est avant `de`. */
function morceau(ligne: Position[], de: number, a: number): Position[] {
  if (a < de) return morceau(ligne, a, de).reverse();
  const total = longueurLigneM(ligne);
  const milieu: Position[] = [];
  for (let i = 0, s = 0; i < ligne.length; i++) {
    if (i > 0) s += distanceM(ligne[i - 1], ligne[i]);
    if (s > de * total && s < a * total) milieu.push(ligne[i]);
  }
  return [pointSurLigne(ligne, de), ...milieu, pointSurLigne(ligne, a)];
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
 * Chaque point est placé à son endroit exact dans la rue, pas au carrefour voisin.
 * Sans graphe ou sans chemin : vol d'oiseau × 1,3, signalé comme approximatif.
 * `capDepart` : sens de marche du véhicule au premier point ; repartir à l'opposé coûte un demi-tour.
 */
export function matriceDistances(points: Position[], graphe: Graphe | null, capDepart?: number): MatriceDistances {
  const n = points.length;
  const d: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  const t: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  const minutes = (m: number) => m / ((reglagesTournee.vitesseMoyenneKmh * 1000) / 60);
  const approx: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));
  const traces = new Map<string, () => Position[]>(); // dessiné seulement si on le demande
  const repli = (i: number, j: number) => {
    d[i][j] = distanceM(points[i], points[j]) * reglagesTournee.coefficientVolOiseau;
    t[i][j] = minutes(d[i][j]);
    approx[i][j] = true;
  };
  const acces = points.map((p, i) => (graphe ? graphe.accesProche(p, i === 0 ? capDepart : undefined) : null));
  const cibles = new Set(acces.flatMap((a) => (a ? graphe!.entrees(a).map((b) => b.noeud) : [])));
  for (let i = 0; i < n; i++) {
    const ai = acces[i];
    if (!graphe || !ai) {
      for (let j = 0; j < n; j++) if (i !== j) repli(i, j);
      continue;
    }
    const ti = graphe.troncons[ai.troncon];
    const dureeI = graphe.dureeTroncon(ai.troncon);
    /** Secondes perdues à repartir à l'opposé du sens de marche. */
    const demiTour = (inverse: boolean) => {
      if (i !== 0 || capDepart === undefined) return 0;
      const { segment } = projeterSurLigne(points[0], ti.coords);
      const e = Math.abs(ecartCap(capDepart, cap(ti.coords[segment], ti.coords[segment + 1])));
      return (inverse ? 180 - e : e) > 120 ? reglagesRecalcul.demiTourS : 0;
    };
    const sorties = graphe.sorties(ai).map((b) => ({ ...b, cout: b.part * dureeI * graphe.poids(ai.troncon) + demiTour(b.inverse), duree: b.part * dureeI + demiTour(b.inverse), distance: b.part * ti.longueur_m }));
    const res = graphe.dijkstra(sorties, cibles);
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const aj = acces[j];
      if (!aj) {
        repli(i, j);
        continue;
      }
      const tj = graphe.troncons[aj.troncon];
      let best: { cout: number; duree: number; distance: number; trace: () => Position[] } | null = null;
      for (const e of graphe.entrees(aj)) {
        const r = res.get(e.noeud);
        if (!r) continue;
        const ajout = e.part * graphe.dureeTroncon(aj.troncon);
        const cout = r.cout + ajout * graphe.poids(aj.troncon);
        if (best && cout >= best.cout) continue;
        best = {
          cout,
          duree: r.duree + ajout,
          distance: r.distance + e.part * tj.longueur_m,
          trace: () => {
            const c = graphe.chemin(res, e.noeud);
            const sortie = sorties.filter((s) => s.noeud === c.depart).sort((x, y) => x.cout - y.cout)[0];
            return [...morceau(ti.coords, ai.f, sortie.inverse ? 0 : 1), ...c.trace, ...morceau(tj.coords, e.inverse ? 1 : 0, aj.f)];
          },
        };
      }
      // Même tronçon : tout droit, si le sens le permet.
      if (ai.troncon === aj.troncon) {
        const inverse = aj.f < ai.f;
        const part = Math.abs(aj.f - ai.f);
        const cout = part * dureeI * graphe.poids(ai.troncon) + demiTour(inverse);
        if ((part === 0 || ti.sens_unique !== (inverse ? 1 : -1)) && (!best || cout < best.cout)) best = { cout, duree: part * dureeI + demiTour(inverse), distance: part * ti.longueur_m, trace: () => morceau(ti.coords, ai.f, aj.f) };
      }
      if (!best) {
        repli(i, j);
        continue;
      }
      d[i][j] = best.distance + ai.distance + aj.distance;
      t[i][j] = best.duree / 60 + minutes(ai.distance + aj.distance);
      const { trace } = best;
      traces.set(`${i}:${j}`, () => [points[i], ...trace(), points[j]]);
    }
  }
  return {
    distance: (i, j) => d[i][j],
    duree: (i, j) => t[i][j],
    approximatif: (i, j) => approx[i][j],
    trace: (i, j) => traces.get(`${i}:${j}`)?.() ?? [points[i], points[j]],
  };
}
