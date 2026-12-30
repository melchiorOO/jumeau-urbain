import { describe, expect, it } from "vitest";
import { abscissesArrets, arriveA, cap, consigne, distanceDite, ecartCap, etatNavigation, itineraire, lienGps, manoeuvres, pointA, projeter } from "@/domaine/navigation";
import type { Position } from "@/domaine/geo";

// Un « L » : 300 m vers l'est, puis 200 m vers le nord (virage à gauche), puis 200 m vers l'est (virage à droite).
const m = (dx: number, dy: number): Position => [5.44 + dx / 80_700, 43.52 + dy / 111_200];
const trace: Position[] = [m(0, 0), m(100, 0), m(200, 0), m(300, 0), m(300, 100), m(300, 200), m(400, 200), m(500, 200)];
const iti = itineraire(trace);

describe("cap et écart", () => {
  it("donne 90° vers l'est et 0° vers le nord", () => {
    expect(cap(m(0, 0), m(100, 0))).toBeCloseTo(90, 0);
    expect(cap(m(0, 0), m(0, 100))).toBeCloseTo(0, 0);
  });
  it("ramène l'écart entre -180 et 180, positif à droite", () => {
    expect(ecartCap(90, 0)).toBe(-90);
    expect(ecartCap(350, 10)).toBe(20);
  });
});

describe("itinéraire", () => {
  it("mesure la longueur et place un point", () => {
    expect(iti.longueur).toBeGreaterThan(690);
    expect(iti.longueur).toBeLessThan(710);
    const p = pointA(iti, 150);
    expect(p[1]).toBeCloseTo(43.52, 5);
  });
  it("trouve le virage à gauche puis à droite, avec la rue", () => {
    const l = manoeuvres(iti, (p) => (p[1] > 43.5208 ? "Rue du Nord" : p[0] > 5.4437 ? "Avenue de l'Est" : "Cours du Sud"));
    expect(l.map((x) => x.type)).toEqual(["depart", "gauche", "droite", "arrivee"]);
    expect(l[1].s).toBeCloseTo(300, -1);
    expect(consigne(l[2])).toBe("Tournez à droite sur Rue du Nord");
  });
});

describe("position sur l'itinéraire", () => {
  it("projette un point proche et mesure l'écart", () => {
    const r = projeter(iti, m(150, 10));
    expect(r.s).toBeCloseTo(150, -1);
    expect(r.ecartM).toBeCloseTo(10, 0);
  });
  it("ne revient pas en arrière quand l'itinéraire repasse au même endroit", () => {
    const allerRetour = itineraire([m(0, 0), m(200, 0), m(0, 0)]);
    expect(projeter(allerRetour, m(50, 0), 250).s).toBeGreaterThan(300);
  });
  it("place les arrêts dans l'ordre et annonce le suivant", () => {
    const arrets = abscissesArrets(iti, [m(200, 5), m(400, 205)]);
    const l = manoeuvres(iti);
    const e = etatNavigation(iti, l, arrets, 100);
    expect(e.prochaine.type).toBe("gauche");
    expect(e.distanceProchaineM).toBeCloseTo(200, -1);
    expect(e.arretSuivant).toBe(0);
    expect(e.distanceArretM).toBeCloseTo(100, -1);
    expect(etatNavigation(iti, l, arrets, 250, 0, 1).arretSuivant).toBe(1);
    expect(etatNavigation(iti, l, arrets, 250, 55).horsItineraire).toBe(true);
  });
});

describe("distance dite", () => {
  it("arrondit comme au volant", () => {
    expect(distanceDite(23)).toBe("20 m");
    expect(distanceDite(338)).toBe("350 m");
    expect(distanceDite(1240)).toBe("1,2 km");
  });
});

it("les liens GPS donnent la latitude puis la longitude de l'arrêt", () => {
  expect(lienGps("google", [5.4474, 43.5297])).toBe("https://www.google.com/maps/dir/?api=1&destination=43.5297%2C5.4474&travelmode=driving&dir_action=navigate");
  expect(lienGps("waze", [5.4474, 43.5297])).toBe("https://waze.com/ul?ll=43.5297%2C5.4474&navigate=yes");
  expect(lienGps("plans", [5.4474, 43.5297])).toBe("https://maps.apple.com/directions?destination=43.5297%2C5.4474&mode=driving");
});

it("arrivé à un arrêt : tout près sur le tracé, pas dans une rue éloignée", () => {
  expect(arriveA(700, 680, 5)).toBe(true);
  expect(arriveA(700, 690, 60)).toBe(true); // garé, l'agent marche
  expect(arriveA(700, 700, 280)).toBe(false);
  expect(arriveA(700, 400, 5)).toBe(false);
});
