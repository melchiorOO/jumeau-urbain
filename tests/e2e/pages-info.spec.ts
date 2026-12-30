import { test, expect } from "@playwright/test";

test("l'adresse principale ouvre l'habitant ; /dev donne les trois liens ; pages sans 404", async ({ page, request }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/signaler$/);
  await page.goto("/dev");
  for (const r of ["Habitant", "Agent municipal", "Mairie"]) await expect(page.getByRole("link", { name: new RegExp(r) }).first()).toBeVisible();
  for (const u of ["/demo", "/sources", "/confidentialite", "/et-apres"]) expect((await request.get(u)).status(), u).toBe(200);
  // Image de partage : celle que la page annonce, sur ce serveur.
  const partage = new URL((await page.locator('meta[property="og:image"]').getAttribute("content"))!);
  const image = await request.get(partage.pathname);
  expect(image.status(), partage.pathname).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/png");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("/dev : la clé ne s'écrit pas sans accès local, ni depuis un autre site", async ({ request }) => {
  // Les tests tournent avec ACCES_LIBRE=0 : comme à travers le lien téléphone.
  expect((await request.get("/api/dev/cle")).status()).toBe(403);
  const r = await request.post("/api/dev/cle", { data: { fournisseur: "simulation" }, headers: { origin: "http://autre-site.example" } });
  expect(r.status()).toBe(403);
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
