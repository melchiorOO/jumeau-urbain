import { describe, expect, test } from "vitest";
import { Graphe } from "../../src/domaine/graphe";
import { cumuler, mesurer, vitessesApprises, type PointTrajet } from "../../src/domaine/vitesses";
import { vitessesParVoie } from "../../src/config/reglages";
import type { Position } from "../../src/domaine/geo";

const LAT = 43.52;
const DEG = 1 / (111_195 * Math.cos((LAT * Math.PI) / 180)); // un mètre vers l'est
const x = (m: number): Position => [5.44 + m * DEG, LAT];
const rue = (categorie: string) => new Graphe([{ id: "r", de: "A", a: "B", sens_unique: 0, longueur_m: 1000, coords: [0, 250, 500, 750, 1000].map(x), categorie }]);
/** Une position toutes les 2 s à vitesse constante. */
const rouler = (kmh: number, n: number): PointTrajet[] => Array.from({ length: n }, (_, i) => ({ p: x((i * 2 * kmh) / 3.6), t: i * 2 }));

describe("vitesses apprises", () => {
  test("sans mesure : les hypothèses de départ", () => expect(vitessesApprises({})).toEqual(vitessesParVoie));

  test("les mesures tirent l'hypothèse vers la réalité, de plus en plus", () => {
    const un = mesurer(rouler(10, 100), rue("residential"));
    expect(un.residential.distanceM).toBeCloseTo(550, 0);
    const peu = vitessesApprises(un).residential;
    let cumul = un;
    for (let i = 0; i < 100; i++) cumul = cumuler(cumul, un);
    const beaucoup = vitessesApprises(cumul).residential;
    expect(peu).toBeLessThan(20);
    expect(peu).toBeGreaterThan(17);
    expect(beaucoup).toBeLessThan(11);
    expect(beaucoup).toBeGreaterThanOrEqual(10);
  });

  test("un feu rouge compte, une pause non", () => {
    const avecArret = (s: number) => [...rouler(20, 20), ...Array.from({ length: s / 2 }, (_, i) => ({ p: x(211.1), t: 40 + i * 2 })), ...rouler(20, 20).map(({ p, t }) => ({ p: x(211.1 + ((p[0] - 5.44) / DEG)), t: t + 40 + s }))];
    const feu = mesurer(avecArret(40), rue("residential")).residential;
    const pause = mesurer(avecArret(400), rue("residential")).residential;
    expect(feu.dureeS).toBeGreaterThan(110);
    expect(pause.dureeS).toBeLessThan(90);
  });

  test("signal perdu, zone piétonne et rue trop loin : rien n'est appris", () => {
    expect(mesurer([{ p: x(0), t: 0 }, { p: x(500), t: 60 }], rue("residential"))).toEqual({});
    expect(mesurer(rouler(5, 50), rue("pedestrian"))).toEqual({});
    expect(mesurer(rouler(20, 50).map(({ p, t }) => ({ p: [p[0], p[1] + 0.001] as Position, t })), rue("residential"))).toEqual({});
  });
});
