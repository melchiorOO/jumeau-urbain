import { expect, test } from "@playwright/test";
import { connecter } from "./outils";

test("l'agent, sur téléphone, simule un trajet et répond à « Toujours là ? »", async ({ page }) => {
  await page.goto("/agent");
  await connecter(page, "agent");
  await expect(page.getByRole("button", { name: /Ma tournée/ })).toBeVisible();
  await page.getByRole("button", { name: /Simuler un trajet/ }).click();
  await expect(page.getByRole("heading", { name: "Toujours là ?" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Oui" }).click();
  await expect(page.getByText(/Merci/)).toBeVisible();
  await page.getByRole("button", { name: /Autour de moi/ }).click();
  await expect(page.getByRole("heading", { name: /Autour de moi/ })).toBeVisible();
  // Le menu du bas reste fixe et ses boutons font au moins 44 px de haut.
  const menu = page.getByRole("navigation", { name: "Menu agent" });
  const h = await menu.getByRole("button", { name: /Autour de moi/ }).boundingBox();
  expect(h!.height).toBeGreaterThanOrEqual(44);
  // Le « + » ouvre en arc les deux façons de commencer.
  await menu.getByRole("button", { name: /prendre une tournée ou à la main/i }).click();
  await expect(menu.getByRole("button", { name: "Prendre une tournée", exact: true })).toBeVisible();
  await expect(menu.getByRole("button", { name: "À la main", exact: true })).toBeVisible();
});

test("sans réseau, la réponse de l'agent est gardée puis envoyée au retour du réseau", async ({ page, context }) => {
  await page.goto("/agent");
  await connecter(page, "agent");
  await page.getByRole("button", { name: /Simuler un trajet/ }).click();
  await expect(page.getByRole("heading", { name: "Toujours là ?" })).toBeVisible({ timeout: 60_000 });
  await context.setOffline(true);
  await page.getByRole("button", { name: "Pas vu" }).click();
  await expect(page.getByText(/en attente de réseau/)).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText(/envoyée\(s\) au retour du réseau/)).toBeVisible({ timeout: 15_000 });
});
