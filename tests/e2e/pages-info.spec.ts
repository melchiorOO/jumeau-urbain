import { test, expect } from "@playwright/test";

test("accueil : trois rôles, chaîne complète, liens du pied de page sans 404", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  for (const r of ["Habitant", "Agent municipal", "Mairie"]) await expect(page.getByRole("link", { name: new RegExp(r) }).first()).toBeVisible();
  for (const u of ["/demo", "/sources", "/confidentialite", "/et-apres", "/opengraph-image"]) expect((await request.get(u)).status(), u).toBe(200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("démo : 13 étapes, et la réinitialisation est refusée sans code mairie", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.locator("ol > li")).toHaveCount(13);
  await page.getByRole("button", { name: /Réinitialiser/ }).click();
  await expect(page.getByText(/Réservé à la mairie/)).toBeVisible();
});

test("sources : les licences de la ville sont listées", async ({ page }) => {
  await page.goto("/sources");
  await expect(page.getByText(/ODbL/).first()).toBeVisible();
  await expect(page.getByText(/Licence Ouverte/).first()).toBeVisible();
});
