import { describe, expect, it } from "vitest";
import { heureDite, jourDit, quandDit } from "@/client/dates";

const maintenant = new Date(2026, 11, 30, 10, 0); // mercredi 30 déc. 2026

describe("jourDit", () => {
  it("dit aujourd'hui et hier", () => {
    expect(jourDit(new Date(2026, 11, 30, 0, 5), maintenant)).toBe("aujourd'hui");
    expect(jourDit(new Date(2026, 11, 29, 23, 50), maintenant)).toBe("hier");
  });
  it("donne le jour de la semaine dans les 7 derniers jours", () => {
    expect(jourDit(new Date(2026, 11, 27, 12), maintenant)).toBe("dimanche");
  });
  it("donne la date au-delà, avec l'année si elle change", () => {
    expect(jourDit(new Date(2026, 11, 12), maintenant)).toBe("12 déc.");
    expect(jourDit(new Date(2025, 10, 3), maintenant)).toBe("3 nov. 2025");
  });
});

describe("heureDite", () => {
  it("écrit l'heure à la française", () => {
    expect(heureDite(new Date(2026, 11, 30, 8, 5))).toBe("8 h 05");
    expect(quandDit(new Date(2026, 11, 30, 14, 30), maintenant)).toBe("aujourd'hui, 14 h 30");
  });
});
