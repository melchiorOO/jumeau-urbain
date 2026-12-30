import { describe, expect, test } from "vitest";
import { coutOrdre, meilleurOrdre, optimiserPartage } from "../../src/domaine/optimisation";
import { construireTournee, dureeArret, type CandidatTournee } from "../../src/domaine/tournee";
import { Graphe, matriceDistances, type TronconGraphe } from "../../src/domaine/graphe";
import { generateur } from "../../src/domaine/alea";
import type { Position } from "../../src/domaine/geo";

/** Durées tirées au hasard, différentes à l'aller et au retour, comme avec des sens uniques. */
function tirage(n: number, graine: number) {
  const g = generateur(graine);
  const t = Array.from({ length: n + 1 }, () => Array.from({ length: n + 1 }, () => 1 + g.nombre() * 20));
  return {
    m: { duree: (i: number, j: number) => (i === j ? 0 : t[i][j]) },
    services: [0, ...Array.from({ length: n }, () => g.entier(3, 40))],
    dangers: [false, ...Array.from({ length: n }, () => g.nombre() < 0.35)],
    ks: Array.from({ length: n }, (_, i) => i + 1),
  };
}
const permutations = (l: number[]): number[][] => (l.length < 2 ? [l] : l.flatMap((x, i) => permutations([...l.slice(0, i), ...l.slice(i + 1)]).map((r) => [x, ...r])));

describe("ordre des arrêts", () => {
  test("égal au meilleur de tous les ordres possibles", () => {
    for (let graine = 1; graine <= 40; graine++) {
      const { m, services, dangers, ks } = tirage(6, graine);
      for (const poids of [0, 0.3]) {
        const parfait = Math.min(...permutations(ks).map((o) => coutOrdre(o, m, services, dangers, poids)));
        const trouve = meilleurOrdre(ks, m, services, dangers, poids);
        expect([...trouve].sort()).toEqual(ks);
        expect(coutOrdre(trouve, m, services, dangers, poids)).toBeCloseTo(parfait, 6);
      }
    }
  });
  test("à plus de 10 arrêts : aucun arrêt perdu, jamais pire que l'ordre de départ", () => {
    const { m, services, dangers, ks } = tirage(16, 7);
    const trouve = meilleurOrdre(ks, m, services, dangers, 0.3);
    expect([...trouve].sort((a, b) => a - b)).toEqual(ks);
    expect(coutOrdre(trouve, m, services, dangers, 0.3)).toBeLessThan(coutOrdre(ks, m, services, dangers, 0.3));
  });
});

describe("partage entre agents", () => {
  const { m, services, dangers, ks } = tirage(12, 3);
  const cats = ["", ...ks.map((k) => (k % 2 ? "voirie" : "tags"))];
  const agents = ["a", "b", "c"].map((id, i) => ({ id, services: i === 2 ? ["voirie", "tags"] : i ? ["tags"] : ["voirie"], dureeMin: 600 }));
  const depart = [ks.filter((k) => k % 2).slice(0, 4), ks.filter((k) => !(k % 2)).slice(0, 4), [9, 11, 10, 12]];
  const cout = (p: number[][]) => p.reduce((s, x) => s + coutOrdre(meilleurOrdre(x, m, services, dangers, 0.3), m, services, dangers, 0.3), 0);
  test("rien de perdu, équilibre gardé, coût plus bas, résultat stable", () => {
    const r = optimiserPartage(depart, agents, cats, "equilibre", m, services, dangers);
    expect(r.flat().sort((a, b) => a - b)).toEqual(ks);
    expect(r.map((x) => x.length)).toEqual([4, 4, 4]);
    expect(cout(r)).toBeLessThan(cout(depart));
    expect(optimiserPartage(depart, agents, cats, "equilibre", m, services, dangers)).toEqual(r);
  });
  test("en mode métier, chacun reste dans son service", () => {
    const r = optimiserPartage(depart, agents, cats, "metier", m, services, dangers);
    r.forEach((part, a) => part.forEach((k) => expect(agents[a].services).toContain(cats[k])));
  });
});

describe("chemin le plus rapide", () => {
  const A: Position = [5.44, 43.52], B: Position = [5.45, 43.52], haut: Position = [5.445, 43.523];
  const rue = (id: string, de: string, a: string, coords: Position[], longueur_m: number, categorie: string, sens_unique: 0 | 1 = 0): TronconGraphe => ({ id, de, a, coords, longueur_m, categorie, sens_unique });
  const cand = (id: string, position: Position, gravite = 3): CandidatTournee => ({ id, position, categorie: "voirie", gravite, score: 50, explication: "test", aReverifier: false });
  test("évite la zone piétonne même si elle est plus courte", () => {
    const g = new Graphe([rue("pieton", "A", "B", [A, B], 800, "pedestrian"), rue("r1", "A", "H", [A, haut], 600, "secondary"), rue("r2", "H", "B", [haut, B], 600, "secondary")]);
    const r = construireTournee({ depot: A, heureDebut: "08:00", dureeDisponibleMin: 200, candidats: [cand("x", B)] }, g);
    expect(r.distanceTotaleM).toBe(2400);
    expect(r.trace).toContainEqual(haut);
  });
  test("n'accroche pas un arrêt à un bout de rue isolé", () => {
    const pres: Position = [5.4501, 43.52];
    const g = new Graphe([rue("r", "A", "B", [A, B], 800, "residential"), rue("isole", "I", "J", [pres, [5.4502, 43.52]], 8, "residential")]);
    const r = construireTournee({ depot: A, heureDebut: "08:00", dureeDisponibleMin: 200, candidats: [cand("x", pres)] }, g);
    expect(r.distancesApproximatives).toBe(false);
  });
  test("un danger élevé passe avant un arrêt mineur quand le détour est faible", () => {
    const g = new Graphe([rue("r", "A", "B", [A, B], 800, "residential")]);
    const r = construireTournee({ depot: A, heureDebut: "08:00", dureeDisponibleMin: 200, sansLimiteDetour: true, candidats: [cand("mineur", [5.4449, 43.52], 2), cand("danger", B, 4)] }, g);
    expect(r.arrets.map((a) => a.incidentId)).toEqual(["danger", "mineur"]);
  });
  test("tournée presque trop longue : l'ordre gardé est le plus rapide de tous", () => {
    let serres = 0;
    for (let graine = 1; graine <= 60; graine++) {
      const h = generateur(graine);
      const cands = Array.from({ length: 5 }, (_, i) => cand(`c${i}`, [5.44 + h.nombre() * 0.03, 43.52 + h.nombre() * 0.02], h.nombre() < 0.4 ? 4 : 2));
      const e = { depot: A, heureDebut: "08:00", sansLimiteDetour: true, candidats: cands };
      const m = matriceDistances([A, ...cands.map((c) => c.position)], null);
      const conduite = (o: number[]) => coutOrdre(o, m, cands.map(() => 0).concat(0), [], 0);
      const service = cands.reduce((s, c) => s + dureeArret(c), 0);
      const rapide = Math.min(...permutations([1, 2, 3, 4, 5]).map(conduite)) + service;
      const libre = construireTournee({ ...e, dureeDisponibleMin: 999 }, null);
      const ordre = (r: typeof libre) => r.arrets.map((a) => cands.findIndex((c) => c.id === a.incidentId) + 1);
      if (conduite(ordre(libre)) + service < rapide + 0.5) continue; // le compromis est déjà le plus rapide
      serres++;
      const r = construireTournee({ ...e, dureeDisponibleMin: rapide + 0.4 }, null);
      if (r.arrets.length === 5) expect(conduite(ordre(r)) + service).toBeCloseTo(rapide, 6);
    }
    expect(serres).toBeGreaterThan(5);
  });
});
