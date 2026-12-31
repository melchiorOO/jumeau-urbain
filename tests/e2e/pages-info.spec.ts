import { test, expect } from "@playwright/test";

test("l'accueil mène aux trois espaces et au suivi, sans défilement horizontal", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("On répare.");
  const contenu = page.getByRole("main");
  for (const [nom, lien] of [["Signaler un problème", "/signaler"], [/^Agent/, "/agent"], [/^Mairie/, "/mairie"]] as const) await expect(contenu.getByRole("link", { name: nom })).toHaveAttribute("href", lien);
  for (const largeur of [360, 1440]) {
    await page.setViewportSize({ width: largeur, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), String(largeur)).toBeLessThanOrEqual(0);
  }
  await page.getByLabel("Code de suivi").fill("abc");
  await page.getByRole("button", { name: "Voir le suivi" }).click();
  await expect(page.getByText(/8 lettres et chiffres/)).toBeVisible();
  await page.getByLabel("Code de suivi").fill("abcd 2345");
  await page.getByRole("button", { name: "Voir le suivi" }).click();
  await expect(page).toHaveURL(/\/suivi\/ABCD2345$/);
  await expect(page.getByText("Code de suivi inconnu.")).toBeVisible();
});

test("hors ligne, l'accueil et le signalement s'ouvrent après une première visite", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await context.setOffline(true);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("On répare.");
  await page.goto("/signaler");
  await expect(page.getByRole("heading", { name: "Signaler un problème" })).toBeVisible();
});

test("/dev donne les trois liens ; pages sans 404", async ({ page, request }) => {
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
