import { describe, expect, test } from "vitest";
import { estimerAggravation, pannesRepetees, comparerCouts, energieGaspillee } from "../../src/domaine/tendances";

const J = 86_400_000;
const maintenant = new Date("2027-01-10T08:00:00Z");
const il = (j: number) => new Date(maintenant.getTime() - j * J).toISOString();

describe("estimerAggravation", () => {
  test("refuse d'estimer avec moins de 3 observations", () => {
    expect(estimerAggravation([{ date: il(4), gravite: 2 }, { date: il(1), gravite: 3 }], maintenant)).toEqual({ assez: false, observations: 2 });
  });
  test("estime une date future quand la gravité monte", () => {
    const e = estimerAggravation([{ date: il(10), gravite: 1 }, { date: il(5), gravite: 2 }, { date: il(0), gravite: 3 }], maintenant);
    expect(e.assez).toBe(true);
    if (!e.assez) return;
    expect(e.penteParJour).toBeCloseTo(0.2);
    expect(e.joursAvantSeuil).toBe(5);
    expect(e.texte).toContain("estimation sur 3 observations");
  });
  test("ne projette rien sans aggravation", () => {
    const e = estimerAggravation([{ date: il(10), gravite: 3 }, { date: il(5), gravite: 3 }, { date: il(0), gravite: 2 }], maintenant);
    expect(e.assez && e.joursAvantSeuil).toBeNull();
  });
});

describe("pannesRepetees", () => {
  const rep = (id: string, j: number, lon = 5.4474, categorie = "voirie") => ({ id, categorie, tronconId: null, position: [lon, 43.5297] as [number, number], resoluLe: il(j) });
  test("3 réparations du même type à moins de 50 m en 6 mois : réfection", () => {
    const g = pannesRepetees([rep("a", 150), rep("b", 90), rep("c", 10, 5.4476)], maintenant);
    expect(g).toHaveLength(1);
    expect(g[0].nombre).toBe(3);
  });
  test("ignore les réparations trop anciennes ou d'un autre type", () => {
    expect(pannesRepetees([rep("a", 300), rep("b", 90), rep("c", 10)], maintenant)).toHaveLength(0);
    expect(pannesRepetees([rep("a", 30, 5.4474, "tags"), rep("b", 90), rep("c", 10)], maintenant)).toHaveLength(0);
  });
});

describe("coûts et énergie", () => {
  test("sans chiffres de la mairie, aucun calcul", () => {
    expect(comparerCouts(3, null, 10000).calculable).toBe(false);
  });
  test("compare le cumul à la réfection", () => {
    const c = comparerCouts(4, 300, 1000);
    expect(c.calculable && c.cumul).toBe(1200);
  });
  test("énergie = puissance × heures", () => {
    const e = energieGaspillee({ type: "lampadaire", puissance_cle: "lampadaireW", heures_par_jour: 10 }, { lampadaireW: 100, gymnaseEclairageW: 0, vitrineW: 0 });
    expect(e.kwhJour).toBe(1);
    expect(e.kwhAn).toBe(365);
  });
});
