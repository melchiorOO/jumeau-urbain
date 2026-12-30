import { describe, expect, test } from "vitest";
import { facteurLimitation, Graphe, matriceDistances, type TronconGraphe } from "../../src/domaine/graphe";
import { mesurer } from "../../src/domaine/vitesses";
import { circulation } from "../../scripts/ville/circulation";
import { generateur } from "../../src/domaine/alea";
import { distanceM, longueurLigneM, type Position } from "../../src/domaine/geo";

const LAT = 43.52;
const DEG = 1 / (111_195 * Math.cos((LAT * Math.PI) / 180));
const pt = (x: number, y = 0): Position => [5.44 + x * DEG, LAT + y / 111_195]; // mètres vers l'est, vers le nord
const rue = (id: string, de: string, a: string, coords: Position[], extra: Partial<TronconGraphe> = {}): TronconGraphe => ({ id, de, a, coords, sens_unique: 0, longueur_m: longueurLigneM(coords), categorie: "residential", ...extra });

describe("position exacte dans la rue", () => {
  const g = new Graphe([rue("r", "A", "B", [pt(0), pt(150), pt(300)])]);
  test("deux points d'une même rue : la distance entre eux, pas celle des carrefours", () => {
    const m = matriceDistances([pt(100), pt(180)], g);
    expect(m.distance(0, 1)).toBeCloseTo(80, 0);
    expect(m.distance(1, 0)).toBeCloseTo(80, 0);
    expect(m.trace(0, 1)).toContainEqual(pt(150));
    expect(longueurLigneM(m.trace(1, 0))).toBeCloseTo(80, 0);
  });
  test("sens unique : on fait le tour pour revenir en arrière", () => {
    const boucle = new Graphe([rue("aller", "A", "B", [pt(0), pt(300)], { sens_unique: 1 }), rue("retour", "B", "A", [pt(300), pt(150, 100), pt(0)], { sens_unique: 1 })]);
    const m = matriceDistances([pt(100), pt(180)], boucle);
    expect(m.distance(0, 1)).toBeCloseTo(80, 0);
    expect(m.distance(1, 0)).toBeGreaterThan(550);
    expect(longueurLigneM(m.trace(1, 0))).toBeCloseTo(m.distance(1, 0), 0);
  });
  test("le tracé va d'un point à l'autre sans trou et sa longueur est la distance annoncée", () => {
    const h = generateur(5);
    const t: TronconGraphe[] = [];
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        const sens = () => h.choix([0, 0, 1, -1] as const);
        if (i < 5) t.push(rue(`h${i}${j}`, `${i},${j}`, `${i + 1},${j}`, [pt(i * 100, j * 100), pt(i * 100 + 50, j * 100 + 5), pt(i * 100 + 100, j * 100)], { sens_unique: sens() }));
        if (j < 5) t.push(rue(`v${i}${j}`, `${i},${j}`, `${i},${j + 1}`, [pt(i * 100, j * 100), pt(i * 100, j * 100 + 100)], { sens_unique: sens() }));
      }
    const points = Array.from({ length: 12 }, () => pt(h.nombre() * 500, h.nombre() * 500));
    const m = matriceDistances(points, new Graphe(t));
    points.forEach((_, i) => points.forEach((__, j) => {
      if (i === j) return;
      const trace = m.trace(i, j);
      expect(m.approximatif(i, j)).toBe(false);
      expect(trace[0]).toEqual(points[i]);
      expect(trace[trace.length - 1]).toEqual(points[j]);
      expect(Math.abs(longueurLigneM(trace) - m.distance(i, j))).toBeLessThan(2);
      for (let k = 2; k < trace.length - 1; k++) expect(distanceM(trace[k - 1], trace[k])).toBeLessThan(101);
    }));
  });
});

describe("sens de marche au recalcul", () => {
  // Deux chemins vers l'arrêt : 400 m derrière, 440 m devant.
  const g = new Graphe([rue("r", "A", "B", [pt(0), pt(200)]), rue("ouest", "A", "C", [pt(0), pt(0, 300)]), rue("est", "B", "C", [pt(200), pt(200, 200), pt(0, 300)])]);
  const premier = (cap?: number) => matriceDistances([pt(110), pt(0, 300)], g, cap).trace(0, 1).some((p) => distanceM(p, pt(0)) < 1);
  test("sans sens connu ou dans le bon sens : le plus rapide", () => {
    expect(premier()).toBe(true);
    expect(premier(270)).toBe(true);
  });
  test("en roulant à l'opposé : on continue plutôt que de faire demi-tour", () => expect(premier(90)).toBe(false));
  test("double chaussée : la voie qui va dans le sens du véhicule", () => {
    const d = new Graphe([rue("est", "A", "B", [pt(0), pt(300)], { sens_unique: 1 }), rue("ouest", "B", "A", [pt(300, 12), pt(0, 12)], { sens_unique: 1 })]);
    expect(d.accesProche(pt(150, 5))!.troncon).toBe(0);
    expect(d.accesProche(pt(150, 5), 270)!.troncon).toBe(1);
  });
});

describe("limitations et accès", () => {
  const minutes = (extra: Partial<TronconGraphe>) => matriceDistances([pt(0), pt(300)], new Graphe([rue("r", "A", "B", [pt(0), pt(300)], extra)])).duree(0, 1);
  test("une route à 80 est plus rapide, une zone 30 plus lente, sans dépasser la limitation", () => {
    const s = (limite_kmh?: number) => minutes({ categorie: "secondary", limite_kmh });
    expect(s(80)).toBeLessThan(s());
    expect(s(50)).toBeCloseTo(s(), 6);
    expect(s(30)).toBeGreaterThan(s());
    expect((0.3 / s(30)) * 60).toBeLessThanOrEqual(30);
    expect(facteurLimitation("residential", 30)).toBe(1);
  });
  test("une voie privée n'est pas un raccourci, mais on y accède si l'arrêt s'y trouve", () => {
    const g = new Graphe([rue("prive", "A", "B", [pt(0), pt(300)], { acces_restreint: true }), rue("n1", "A", "H", [pt(0), pt(150, 200)]), rue("n2", "H", "B", [pt(150, 200), pt(300)])]);
    expect(matriceDistances([pt(0), pt(300)], g).distance(0, 1)).toBeGreaterThan(450);
    expect(matriceDistances([pt(0), pt(40)], g).distance(0, 1)).toBeCloseTo(40, 0);
  });
  test("même un très long détour vaut mieux qu'une voie privée ; la durée annoncée reste réaliste", () => {
    const g = new Graphe([rue("prive", "A", "B", [pt(0), pt(100)], { acces_restreint: true }), rue("n1", "A", "H", [pt(0), pt(50, 3000)]), rue("n2", "H", "B", [pt(50, 3000), pt(100)])]);
    expect(matriceDistances([pt(0, 20), pt(100, 20)], g).distance(0, 1)).toBeGreaterThan(5000);
    // Arrêt au fond d'une impasse privée : atteint, sans minutes imaginaires.
    const impasse = new Graphe([rue("r", "A", "B", [pt(0), pt(300)]), rue("p", "B", "C", [pt(300), pt(400)], { acces_restreint: true })]);
    const m = matriceDistances([pt(0), pt(400)], impasse);
    expect(m.approximatif(0, 1)).toBe(false);
    expect(m.distance(0, 1)).toBeCloseTo(400, 0);
    expect(m.duree(0, 1)).toBeLessThan(2);
  });
  test("rouler vite sur une route à 80 n'apprend pas qu'on roule vite en ville", () => {
    const trajet = Array.from({ length: 10 }, (_, i) => ({ p: pt((i * 2 * 44.8) / 3.6), t: i * 2 }));
    const { tertiary: x } = mesurer(trajet, new Graphe([rue("r", "A", "B", [pt(0), pt(300)], { categorie: "tertiary", limite_kmh: 80 })]));
    expect((x.distanceM / x.dureeS) * 3.6).toBeCloseTo(28, 0); // 44,8 km/h à 80 vaut 28 km/h à 50
  });
  test("étiquettes OpenStreetMap", () => {
    expect(circulation({ maxspeed: "30" })).toEqual({ vitesse_max_kmh: 30 });
    expect(circulation({ maxspeed: "FR:urban" })).toEqual({ vitesse_max_kmh: 50 });
    expect(circulation({ maxspeed: "none", access: "private" })).toEqual({ acces_restreint: true });
    expect(circulation({ access: "no", motor_vehicle: "yes" })).toEqual({});
  });
});
