import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { CODES } from "../../playwright.config";

export async function connecter(page: Page, role: "agent" | "mairie") {
  await page.locator("input").first().fill(CODES[role]);
  await page.getByRole("button", { name: "Entrer" }).click();
}

export async function session(api: APIRequestContext, role: "agent" | "mairie") {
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
