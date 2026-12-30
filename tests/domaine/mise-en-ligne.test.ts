import { describe, expect, test } from "vitest";
import { adressePostgres } from "@/donnees/db";
import { ipDe } from "@/serveur/api";

describe("adresse de la base", () => {
  test("sans réglage : base locale", () => expect(adressePostgres({})).toBeNull());
  test("en ligne : la base fournie par Netlify", () => expect(adressePostgres({ NETLIFY_DB_URL: "postgres://n" })).toBe("postgres://n"));
  test("DATABASE_URL passe avant", () => expect(adressePostgres({ DATABASE_URL: "postgres://a", NETLIFY_DB_URL: "postgres://n" })).toBe("postgres://a"));
});

test("sur Netlify, un en-tête inventé ne change pas l'adresse du visiteur", () => {
  const requete = new Request("https://exemple.fr", { headers: { "x-nf-client-connection-ip": "1.2.3.4", "cf-connecting-ip": "9.9.9.9", "x-forwarded-for": "8.8.8.8" } });
  expect(ipDe(requete)).toBe("1.2.3.4");
});
