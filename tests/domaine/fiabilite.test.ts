import { expect, test } from "vitest";
import { fiabilite } from "../../src/domaine/fiabilite";

const s = (ia: string | null, habitant: string | null, finale: string | null, simulee = false) => ({ categorieIa: ia, categorieConfirmee: habitant, categorieFinale: finale, simulee });

test("compte ce que l'habitant confirme et ce que les agents gardent", () => {
  const f = fiabilite([s("voirie", "voirie", "voirie"), s("voirie", "dechets", "dechets"), s("tags", "tags", "mobilier"), s(null, "eclairage", "eclairage")]).ia;
  expect(f.total).toBe(4);
  expect(f.confirmesParHabitant).toBe(2);
  expect(f.tauxHabitant).toBe(0.5);
  expect(f.justesApresAgents).toBe(1);
  expect(f.tauxFinal).toBe(0.25);
  expect(f.nonReconnus).toBe(1);
});

test("l'analyse simulée ne compte pas dans la fiabilité de l'IA", () => {
  const f = fiabilite([s("voirie", "voirie", "voirie", true)]);
  expect(f.ia.total).toBe(0);
  expect(f.ia.tauxHabitant).toBeNull();
  expect(f.simulee.total).toBe(1);
});

test("sans réponse de l'habitant, pas de taux inventé", () => {
  expect(fiabilite([s("voirie", null, null)]).ia.tauxHabitant).toBeNull();
});
