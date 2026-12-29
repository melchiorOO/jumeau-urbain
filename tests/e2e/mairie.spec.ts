import { expect, test } from "@playwright/test";
import { connecter } from "./outils";

test("la mairie voit le jumeau, propose une tournée, la modifie et la valide", async ({ page }) => {
  await page.goto("/mairie");
  await connecter(page, "mairie");
  await expect(page.getByRole("heading", { name: "Jumeau numérique" })).toBeVisible();
  await expect(page.getByText(/danger.* immédiat/).first()).toBeVisible();
  await expect(page.getByText("Données de démonstration").first()).toBeVisible();
  await page.getByRole("button", { name: "Décider" }).click();
  await page.getByRole("button", { name: /Proposer la tournée du jour/ }).click();
  await expect(page.getByText(/évités/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/astreinte alertée/).first()).toBeVisible();
  await page.getByRole("button", { name: "Retirer l'arrêt 1", exact: true }).click();
  await expect(page.getByText(/Proposition d'origine/)).toBeVisible();
  await page.getByRole("button", { name: "Valider" }).click();
  await expect(page.getByText(/Tournée validée/)).toBeVisible();
  await expect(page.getByText("Cette semaine")).toBeVisible();
  await expect(page.getByText(/Étudier une réfection/).first()).toBeVisible();
});

test("fiche incident : gravité, priorité expliquée, organisme, historique", async ({ page }) => {
  await page.goto("/mairie");
  await connecter(page, "mairie");
  await page.getByRole("heading", { name: /Par priorité/ }).waitFor();
  await page.locator("ul li button").filter({ hasText: /gravité/ }).first().click();
  await expect(page.getByText("Priorité")).toBeVisible();
  await expect(page.getByText("Organisme :", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Historique" })).toBeVisible();
});

test("impact : mode de l'IA, garde-fous et fiabilité mesurée sur le terrain seulement", async ({ page }) => {
  await page.goto("/mairie#impact");
  await connecter(page, "mairie");
  await expect(page.getByText(/Mode\s: Simulation/)).toBeVisible();
  await expect(page.getByText(/Garde-fous/)).toBeVisible();
  await expect(page.getByText(/Bien classés du premier coup/)).toBeVisible();
  await expect(page.getByText(/données de démonstration ne comptent pas/)).toBeVisible();
});

test("fiche incident : la source de l'analyse est dite (simulée ou IA)", async ({ page }) => {
  await page.goto("/mairie");
  await connecter(page, "mairie");
  await page.getByRole("heading", { name: /Par priorité/ }).waitFor();
  await page.locator("ul li button").filter({ hasText: /gravité/ }).first().click();
  await expect(page.getByText(/Analyse\s:/)).toBeVisible();
});
