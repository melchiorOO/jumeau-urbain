import { readFileSync } from "node:fs";
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { CODES } from "../../playwright.config";

type Role = "agent" | "mairie";
export const fichierSession = (role: Role) => `.donnees/e2e-session-${role}-${process.env.PORT_E2E ?? 3100}.json`;
const cookies = (role: Role) => (JSON.parse(readFileSync(fichierSession(role), "utf8")) as { cookies: { name: string; value: string; domain: string; path: string }[] }).cookies;

/** Saisie du code à l'écran, comme un vrai utilisateur. */
export async function connecterParCode(page: Page, role: Role) {
  await page.locator("input").first().fill(CODES[role]);
  await page.getByRole("button", { name: "Entrer" }).click();
}

/** Session ouverte au départ des tests, sans repasser par le formulaire. */
export async function connecter(page: Page, role: Role) {
  await page.context().addCookies(cookies(role).map(({ name, value, domain, path }) => ({ name, value, domain, path })));
  await page.reload();
}

export async function session(api: APIRequestContext, role: Role) {
  const r = await api.post("/api/session", { data: { code: CODES[role] } });
  expect(r.ok()).toBeTruthy();
}

let n = 0;
/** Envoi direct d'un signalement d'habitant avec une photo d'exemple. */
export async function signaler(api: APIRequestContext, o: { navigateurId: string; position: [number, number]; exempleId?: string; texte?: string }) {
  const r = await api.post("/api/signalements", {
    data: { photo: null, exempleId: o.exempleId ?? "exemple-nid-de-poule", texte: o.texte ?? `test ${++n}`, position: o.position, sourcePosition: "navigateur", navigateurId: o.navigateurId, contact: null, floutageOk: true },
  });
  expect(r.ok()).toBeTruthy();
  return (await r.json()).data;
}

/** Démo remise à neuf : les cinq incidents ouverts, aucune tournée. À appeler avec un contexte à part de la page. */
export async function demoNeuve(api: APIRequestContext) {
  const cookie = cookies("mairie").map((c) => `${c.name}=${c.value}`).join("; ");
  const r = await api.post("/api/demo", { data: { action: "charger", aussiTerrain: true }, headers: { cookie } });
  expect(r.ok()).toBeTruthy();
}

/** Glisse le bouton « à glisser » sur une part de sa course (1 = jusqu'au bout). */
export async function glisser(page: Page, part = 1) {
  const poignee = page.locator("[data-poignee]").last();
  await poignee.scrollIntoViewIfNeeded();
  const b = (await poignee.boundingBox())!;
  const largeur = await poignee.evaluate((e) => e.parentElement!.clientWidth);
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + (largeur - b.width) * part + (part === 1 ? 20 : 0), y, { steps: 10 });
  await page.mouse.up();
}

export async function commencerService(page: Page) {
  await page.goto("/agent");
  await connecter(page, "agent");
  await expect(page.getByText("Start My Shift").first()).toBeVisible();
  await glisser(page);
  await expect(page.getByRole("navigation", { name: "Menu agent" })).toBeVisible();
}
