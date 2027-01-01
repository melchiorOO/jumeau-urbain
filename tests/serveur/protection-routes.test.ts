import { afterEach, describe, expect, test, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => {} }));
import { z } from "zod";
import { corpsValide, route } from "@/serveur/api";
import { POST as connexion } from "@/app/api/session/route";

const ctx = { params: Promise.resolve({}) };
const ecrire = (entetes: Record<string, string>, method = "POST") => {
  const fn = vi.fn(async () => new Response("fait"));
  const reponse = route(fn)(new Request("http://localhost:3000/api/demo", { method, headers: { host: "localhost:3000", ...entetes } }), ctx);
  return reponse.then((r) => ({ statut: r.status, appele: fn.mock.calls.length > 0 }));
};

describe("écriture demandée par un autre site", () => {
  test.each([
    [{ "sec-fetch-site": "cross-site" }],
    [{ "sec-fetch-site": "same-site" }],
    [{ origin: "https://pirate.example" }],
    [{ origin: "null" }],
    [{ origin: "http://localhost:4000" }],
  ])("refusée sans toucher à la route : %o", async (entetes) => {
    expect(await ecrire(entetes as Record<string, string>)).toEqual({ statut: 403, appele: false });
  });

  test.each([[{ "sec-fetch-site": "same-origin" }], [{ origin: "http://localhost:3000" }], [{}]])("acceptée depuis le site : %o", async (entetes) => {
    expect(await ecrire(entetes as Record<string, string>)).toEqual({ statut: 200, appele: true });
  });

  test("la lecture n'est pas concernée", async () => {
    expect((await ecrire({ "sec-fetch-site": "cross-site" }, "GET")).statut).toBe(200);
  });
});

describe("essais de code", () => {
  afterEach(() => vi.unstubAllEnvs());

  test("changer d'adresse ne donne pas plus d'essais", async () => {
    vi.stubEnv("CODE_MAIRIE", "bon-code-de-test");
    vi.stubEnv("SECRET_SESSION", "secret-de-test-assez-long");
    const essai = (code: string, i: number) =>
      connexion(new Request("http://localhost:3000/api/session", { method: "POST", headers: { "x-forwarded-for": `10.0.0.${i}` }, body: JSON.stringify({ code }) }), ctx);
    expect((await essai("bon-code-de-test", 0)).status).toBe(200);
    for (let i = 1; i <= 50; i++) expect((await essai("faux", i)).status).toBe(401);
    expect((await essai("faux", 51)).status).toBe(429);
    expect((await essai("bon-code-de-test", 52)).status).toBe(429);
  });
});

describe("taille des envois", () => {
  const lire = (body: BodyInit, plus: object = {}) => corpsValide(new Request("http://localhost/x", { method: "POST", body, ...plus }), z.object({ a: z.string() }));

  test("un envoi normal, accents compris, est lu", async () => {
    expect(await lire(JSON.stringify({ a: "é".repeat(300_000) }))).toEqual({ a: "é".repeat(300_000) });
  });
  test("un envoi énorme est coupé, même sans taille annoncée", async () => {
    const flux = new ReadableStream({ pull: (c) => c.enqueue(new Uint8Array(100_000).fill(32)) }); // sans fin
    await expect(lire(flux, { duplex: "half" })).rejects.toMatchObject({ status: 413 });
  });
  test("un corps illisible reste une erreur 400", async () => {
    await expect(lire("{")).rejects.toMatchObject({ status: 400 });
  });
});
