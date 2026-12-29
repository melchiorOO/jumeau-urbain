import { describe, expect, test } from "vitest";
import { construireTournee, recalculerTournee, type CandidatTournee } from "../../src/domaine/tournee";
import { Graphe, type TronconGraphe } from "../../src/domaine/graphe";
import type { Position } from "../../src/domaine/geo";

// Petite grille de rues de 5 × 5 nœuds, espacés d'environ 100 m.
const PAS = 0.0009;
const O: Position = [5.44, 43.52];
const p = (i: number, j: number): Position => [O[0] + i * PAS * 1.38, O[1] + j * PAS];
function grille(): Graphe {
  const t: TronconGraphe[] = [];
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      if (i < 4) t.push({ id: `h${i}${j}`, de: `${i},${j}`, a: `${i + 1},${j}`, sens_unique: 0, longueur_m: 100, coords: [p(i, j), p(i + 1, j)] });
      if (j < 4) t.push({ id: `v${i}${j}`, de: `${i},${j}`, a: `${i},${j + 1}`, sens_unique: 0, longueur_m: 100, coords: [p(i, j), p(i, j + 1)] });
    }
  return new Graphe(t);
}
const cand = (id: string, pos: Position, gravite: number, score: number, extra: Partial<CandidatTournee> = {}): CandidatTournee => ({
  id, position: pos, categorie: "voirie", gravite, score, explication: "test", aReverifier: false, ...extra,
});

describe("tournée", () => {
  const g = grille();
  const base = { depot: p(0, 0), heureDebut: "08:00", dureeDisponibleMin: 240 };

  test("danger 5 absent de la tournée, en alerte d'astreinte", () => {
    const r = construireTournee({ ...base, candidats: [cand("d5", p(2, 2), 5, 90), cand("g4", p(3, 3), 4, 70)] }, g);
    expect(r.arrets.map((a) => a.incidentId)).not.toContain("d5");
    expect(r.alertesAstreinte.map((a) => a.incidentId)).toEqual(["d5"]);
    expect(r.arrets.map((a) => a.incidentId)).toContain("g4");
  });

  test("durée respectée", () => {
    const cands = Array.from({ length: 12 }, (_, k) => cand(`c${k}`, p(k % 5, Math.floor(k / 5)), 4, 60 - k));
    const r = construireTournee({ ...base, dureeDisponibleMin: 90, candidats: cands }, g);
    expect(r.dureeTotaleMin).toBeLessThanOrEqual(90);
    expect(r.arrets.length).toBeGreaterThan(0);
    expect(r.nonRetenus.length).toBeGreaterThan(0);
  });

  test("ordre stable : mêmes entrées, même tournée", () => {
    const cands = [cand("a", p(4, 4), 4, 70), cand("b", p(1, 0), 2, 20), cand("c", p(4, 0), 3, 40), cand("d", p(0, 4), 4, 65)];
    const r1 = construireTournee({ ...base, candidats: cands }, g);
    const r2 = construireTournee({ ...base, candidats: [...cands].reverse() }, g);
    expect(r1.arrets.map((a) => a.incidentId)).toEqual(r2.arrets.map((a) => a.incidentId));
  });

  test("tournée vide gérée", () => {
    const r = construireTournee({ ...base, candidats: [] }, g);
    expect(r.arrets).toEqual([]);
    expect(r.distanceTotaleM).toBe(0);
  });

  test("un petit incident sur le chemin est ajouté, un lointain non", () => {
    const loin: Position = [O[0] + 0.05, O[1] + 0.05];
    const r = construireTournee({ ...base, candidats: [cand("g4", p(4, 0), 4, 70), cand("surLeChemin", p(2, 0), 2, 20), cand("loin", loin, 2, 25)] }, g);
    const ids = r.arrets.map((a) => a.incidentId);
    expect(ids).toContain("surLeChemin");
    expect(ids).not.toContain("loin");
    expect(r.arrets.find((a) => a.incidentId === "surLeChemin")?.raison).toMatch(/Sur le chemin, détour de \d+ m/);
  });

  test("les distances suivent le réseau (pas de diagonale)", () => {
    const r = construireTournee({ ...base, candidats: [cand("coin", p(2, 2), 4, 70)] }, g);
    // Aller 400 m par les rues, retour 400 m.
    expect(r.distanceTotaleM).toBeGreaterThanOrEqual(790);
    expect(r.distancesApproximatives).toBe(false);
  });

  test("sans réseau : repli vol d'oiseau × 1,3 signalé", () => {
    const r = construireTournee({ ...base, candidats: [cand("x", p(2, 2), 4, 70)] }, null);
    expect(r.distancesApproximatives).toBe(true);
  });

  test("retirer un arrêt raccourcit la tournée", () => {
    const cands = [cand("a", p(4, 4), 4, 70), cand("b", p(4, 0), 4, 60)];
    const r = construireTournee({ ...base, candidats: cands }, g);
    const raisons = Object.fromEntries(r.arrets.map((a) => [a.incidentId, a.raison]));
    const r2 = recalculerTournee({ ...base, candidats: cands }, ["b"], raisons, g);
    expect(r2.distanceTotaleM).toBeLessThan(r.distanceTotaleM);
    expect(r2.arrets[0].raison).toBe(raisons.b);
  });
});
