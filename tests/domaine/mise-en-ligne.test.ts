import { afterEach, describe, expect, test, vi } from "vitest";
import { adressePostgres } from "@/donnees/db";
import { ipDe } from "@/serveur/api";

describe("adresse de la base", () => {
  test("sans réglage : base locale", () => expect(adressePostgres({})).toBeNull());
  test("en ligne : la base fournie par Netlify", () => expect(adressePostgres({ NETLIFY_DB_URL: "postgres://n" })).toBe("postgres://n"));
  test("DATABASE_URL passe avant", () => expect(adressePostgres({ DATABASE_URL: "postgres://a", NETLIFY_DB_URL: "postgres://n" })).toBe("postgres://a"));
});

afterEach(() => vi.unstubAllEnvs());

test("sur Netlify, un en-tête inventé ne change pas l'adresse du visiteur", () => {
  vi.stubEnv("SITE_ID", "essai");
  const requete = new Request("https://exemple.fr", { headers: { "x-nf-client-connection-ip": "1.2.3.4", "cf-connecting-ip": "9.9.9.9", "x-forwarded-for": "8.8.8.8" } });
  expect(ipDe(requete)).toBe("1.2.3.4");
});

test("hors Netlify, l'en-tête de Netlify est ignoré", () => {
  for (const v of ["NETLIFY", "SITE_ID", "NETLIFY_DB_URL"]) vi.stubEnv(v, "");
  const requete = new Request("https://exemple.fr", { headers: { "x-nf-client-connection-ip": "1.2.3.4", "cf-connecting-ip": "9.9.9.9" } });
  expect(ipDe(requete)).toBe("9.9.9.9");
});
