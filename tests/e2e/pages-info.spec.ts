import { test, expect } from "@playwright/test";
import { connecterParCode, glisser } from "./outils";

test("l'accueil ouvre directement le signalement, avec une seule connexion pour la ville", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Signaler un problème" })).toBeVisible();
  await expect(page.locator("button", { hasText: "Prendre une photo" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^(Agent|Mairie)$/ })).toHaveCount(0);
  await expect(page.getByRole("banner").getByRole("link", { name: /Se connecter/ })).toHaveAttribute("href", "/connexion");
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

test("connexion : le code mène à l'espace agent ou à l'espace mairie", async ({ page, context }) => {
  await page.goto("/connexion");
  await page.getByLabel("Code d'accès").fill("faux");
  await page.getByRole("button", { name: "Entrer" }).click();
  await expect(page.getByText("Code incorrect.")).toBeVisible();
  for (const role of ["agent", "mairie"] as const) {
    await context.clearCookies();
    await page.goto("/connexion");
    await connecterParCode(page, role);
    await expect(page).toHaveURL(new RegExp(`/${role}(#.*)?$`));
    // Next garde la page précédente, masquée : on vérifie que le code n'est plus demandé à l'écran.
    await expect(page.getByRole("textbox", { name: "Code d'accès" })).toHaveCount(0);
    await expect(page.getByText(role === "agent" ? "Start My Shift" : "Tournées").first()).toBeVisible();
  }
});

test("un signalement complet se fait depuis l'accueil", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ longitude: 5.4561, latitude: 43.5312 });
  await page.goto("/");
  await page.getByRole("button", { name: /photo d'exemple/ }).click();
  await page.getByRole("button", { name: /Nid-de-poule/ }).click();
  await expect(page.getByText("Glisser pour signaler").first()).toBeVisible();
  await glisser(page);
  await expect(page.getByText(/On a compris/)).toBeInViewport({ timeout: 20_000 });
  await page.getByRole("button", { name: "Oui" }).click();
  await expect(page.getByText("Merci, votre signalement est enregistré.")).toBeInViewport();
});

test("hors ligne, l'accueil et le signalement s'ouvrent après une première visite", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await context.setOffline(true);
  await page.goto("/");
  await expect(page.getByText("On répare.")).toBeVisible();
  await expect(page.locator("button", { hasText: "Prendre une photo" })).toBeVisible();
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

test("démo : 10 étapes, et la réinitialisation est refusée sans code mairie", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.locator("ol > li")).toHaveCount(10);
  await page.getByRole("button", { name: /Réinitialiser/ }).click();
  await expect(page.getByText(/Réservé à la mairie/)).toBeVisible();
});

test("sources : les licences de la ville sont listées", async ({ page }) => {
  await page.goto("/sources");
  await expect(page.getByText(/ODbL/).first()).toBeVisible();
  await expect(page.getByText(/Licence Ouverte/).first()).toBeVisible();
});
