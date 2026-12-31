import { describe, expect, test } from "vitest";
import { reglagesTournee } from "@/config/reglages";
import { estimerAggravation } from "@/domaine/tendances";
import { construireTournee, type CandidatTournee } from "@/domaine/tournee";

test("beaucoup d'incidents : seuls les plus prioritaires sont comparés, les autres sont listés", () => {
  const total = reglagesTournee.candidatsMax + 20;
  const candidats = Array.from({ length: total }, (_, i) => ({ id: `i${String(i).padStart(3, "0")}`, position: [5.44 + i * 0.0001, 43.52], categorie: "voirie", gravite: i === total - 1 ? 4 : 2, score: total - i, explication: "essai", aReverifier: false }) as unknown as CandidatTournee);
  const r = construireTournee({ depot: [5.44, 43.52], heureDebut: "08:00", dureeDisponibleMin: 150, candidats, arretsMax: 6 }, null);
  expect(r.arrets.map((a) => a.incidentId)).toContain(`i0${total - 1}`); // le danger passe avant, même avec le plus petit score
  expect(r.nonRetenus.filter((n) => n.raison.startsWith("Trop d'incidents"))).toHaveLength(20);
  expect(r.arrets.length + r.nonRetenus.length).toBe(total);
});

describe("aggravation presque nulle", () => {
  test("aucune date absurde, aucune erreur", () => {
    const t0 = Date.parse("2026-12-01T00:00:00Z");
    const obs = [[0, 2], [5 * 86_400_000, 3], [10 * 86_400_000 + 1, 2]].map(([d, gravite]) => ({ date: new Date(t0 + d).toISOString(), gravite }));
    for (const decalage of [-2, 0, 2]) {
      const o = obs.map((x, i) => (i === 1 ? { ...x, date: new Date(Date.parse(x.date) + decalage).toISOString() } : x));
      expect(estimerAggravation(o, new Date(t0 + 11 * 86_400_000))).toMatchObject({ assez: true, dateSeuil: null });
    }
    const montee = [0, 1, 2].map((j) => ({ date: new Date(t0 + j * 86_400_000).toISOString(), gravite: 1 + j }));
    expect(estimerAggravation(montee, new Date(t0 + 2 * 86_400_000))).toMatchObject({ joursAvantSeuil: 1 });
  });
});
