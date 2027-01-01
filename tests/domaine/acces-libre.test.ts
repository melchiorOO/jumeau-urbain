import { afterEach, describe, expect, test, vi } from "vitest";
import { accesLibre, sessionDeRequete } from "../../src/serveur/session";

const req = (host: string, entetes: Record<string, string> = {}) => new Request(`http://${host}/api/incidents`, { headers: { host, ...entetes } });

describe("accès sans code", () => {
  afterEach(() => vi.unstubAllEnvs());

  test("ouvert depuis ce PC ou le réseau local", () => {
    expect(accesLibre(req("localhost:3000"))).toBe(true);
    expect(accesLibre(req("127.0.0.1:3000"))).toBe(true);
    expect(accesLibre(req("192.168.1.20:3000"))).toBe(true);
    expect(sessionDeRequete(req("localhost:3000"))?.role).toBe("mairie");
  });

  test("fermé à travers le tunnel : les codes restent exigés", () => {
    expect(accesLibre(req("abc-def.trycloudflare.com"))).toBe(false);
    expect(accesLibre(req("localhost:3000", { "cf-connecting-ip": "203.0.113.5" }))).toBe(false);
    expect(sessionDeRequete(req("abc-def.trycloudflare.com"))).toBeNull();
  });

  test("fermé à un nom de domaine qui ressemble à une adresse locale", () => {
    for (const h of ["10.pirate.example", "127.0.0.1.pirate.example", "192.168.1.20.pirate.example"]) expect(accesLibre(req(`${h}:3000`))).toBe(false);
  });

  test("ACCES_LIBRE=0 remet les codes partout", () => {
    vi.stubEnv("ACCES_LIBRE", "0");
    expect(accesLibre(req("localhost:3000"))).toBe(false);
  });
});
