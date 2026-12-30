import { describe, expect, test } from "vitest";
import { effetPassage, peutDemander, vitesseKmh } from "../../src/domaine/passages";
import { reglagesPassage } from "../../src/config/reglages";

const maintenant = new Date("2027-01-10T10:00:00Z");

describe("peutDemander", () => {
  test("pose la question à pied, à moins de 60 m", () => {
    expect(peutDemander({ distanceM: 40, vitesseKmh: 4, derniereQuestion: null, maintenant }).ok).toBe(true);
  });
  test("refuse au-delà de 60 m", () => {
    expect(peutDemander({ distanceM: 61, vitesseKmh: 4, derniereQuestion: null, maintenant }).ok).toBe(false);
  });
  test("refuse au-dessus de 10 km/h", () => {
    expect(peutDemander({ distanceM: 10, vitesseKmh: 25, derniereQuestion: null, maintenant })).toEqual({ ok: false, raison: "en mouvement rapide (pas de question au volant)" });
  });
  test("refuse une deuxième question dans les 24 h", () => {
    expect(peutDemander({ distanceM: 10, vitesseKmh: 0, derniereQuestion: "2027-01-09T12:00:00Z", maintenant }).ok).toBe(false);
    expect(peutDemander({ distanceM: 10, vitesseKmh: 0, derniereQuestion: "2027-01-09T09:00:00Z", maintenant }).ok).toBe(true);
  });
  test("en mode navigation, accepte en roulant et un peu plus loin, mais garde les 24 h", () => {
    expect(peutDemander({ distanceM: 180, vitesseKmh: 30, derniereQuestion: null, maintenant, conduite: true }).ok).toBe(true);
    expect(peutDemander({ distanceM: 300, vitesseKmh: 30, derniereQuestion: null, maintenant, conduite: true }).ok).toBe(false);
    expect(peutDemander({ distanceM: 10, vitesseKmh: 30, derniereQuestion: "2027-01-09T12:00:00Z", maintenant, conduite: true }).ok).toBe(false);
  });
  test("le réglage coupé revient à la règle de la mission (rien au volant)", () => {
    const sansConduite = { ...reglagesPassage, conduite: { ...reglagesPassage.conduite, autorisee: false } };
    expect(peutDemander({ distanceM: 10, vitesseKmh: 30, derniereQuestion: null, maintenant, conduite: true }, sansConduite).ok).toBe(false);
  });
});

describe("effetPassage", () => {
  test("oui confirme", () => expect(effetPassage([], "oui")).toBe("confirme"));
  test("un premier non donne « peut-être réparé »", () => expect(effetPassage(["oui"], "non")).toBe("peut_etre_repare"));
  test("deux non résolvent", () => expect(effetPassage(["non"], "non")).toBe("resolu"));
  test("un oui entre deux non remet le compte à zéro", () => expect(effetPassage(["non", "oui"], "non")).toBe("peut_etre_repare"));
  test("pas vu ne change rien", () => expect(effetPassage(["non"], "pas_vu")).toBe("aucun"));
});

test("vitesse calculée entre deux positions", () => {
  expect(vitesseKmh(100, 72_000)).toBeCloseTo(5);
  expect(vitesseKmh(100, 0)).toBeNull();
});
