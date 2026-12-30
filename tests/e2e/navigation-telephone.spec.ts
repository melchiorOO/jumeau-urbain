import { expect, test } from "@playwright/test";
import { commencerService, demoNeuve, session } from "./outils";

test.beforeEach(({ request }) => demoNeuve(request));

test("navigation : la tournée validée se conduit en vue véhicule, d'arrêt en arrêt", async ({ page }) => {
  test.setTimeout(240_000); // la conduite simulée va jusqu'au premier arrêt, parfois à 2 km
  await commencerService(page);
  await page.getByRole("button", { name: /Ma tournée/ }).click();
  await page.getByRole("button", { name: /Proposer ma tournée/ }).click();
  await page.getByRole("button", { name: "Valider" }).click({ timeout: 30_000 });
  // Le brief avant le départ : des missions, pas de matériel.
  await page.getByRole("button", { name: "Démarrer" }).click();
  await expect(page.getByRole("heading", { name: "Vos missions" })).toBeVisible();
  await expect(page.getByText(/Prendre une photo/)).toBeVisible();
  await expect(page.getByText(/matériel/i)).toHaveCount(0);
  await page.getByRole("button", { name: "Simuler la conduite" }).click();

  const nav = page.getByRole("dialog", { name: "Navigation de la tournée" });
  await expect(nav).toBeVisible();
  await expect(nav.getByText(/Partez|Tournez|Serrez|Continuez|Faites demi-tour/).first()).toBeVisible();
  await expect(nav.getByText(/^\d+ arrêts?$/)).toBeVisible();
  await expect(nav.getByText(/Arrivée prévue|km restants/)).toHaveCount(0);
  await expect(nav.getByText(/km\/h/)).toBeVisible();

  // Le véhicule simulé s'arrête au premier arrêt.
  await expect(nav.getByRole("button", { name: "C'est fait" })).toBeVisible({ timeout: 200_000 });
  await nav.getByRole("button", { name: "C'est fait" }).click();
  await expect(nav.getByText(/Tournez|Serrez|Continuez|Faites demi-tour|Partez/).first()).toBeVisible({ timeout: 15_000 });
  await nav.getByRole("button", { name: "Quitter" }).click();
  await expect(nav).toBeHidden();
});

test("en navigation, « Toujours là ? » est accepté en roulant ; hors navigation, refusé au volant", async ({ request }) => {
  await session(request, "agent");
  const liste = (await (await request.get("/api/incidents")).json()).data.incidents as { id: string; position: [number, number]; statut: string; gravite: number }[];
  const [a, b] = liste.filter((i) => i.statut !== "resolu" && i.statut !== "rejete" && i.gravite < 5);
  const pres = (p: [number, number]): [number, number] => [p[0] + 0.001, p[1]]; // environ 80 m
  const auVolant = await request.post("/api/passages", { data: { incidentId: a.id, reponse: "oui", position: pres(a.position), vitesseKmh: 30, sessionAgent: "e2e-nav" } });
  expect(auVolant.status()).toBe(409);
  const enNavigation = await request.post("/api/passages", { data: { incidentId: b.id, reponse: "oui", position: pres(b.position), vitesseKmh: 30, sessionAgent: "e2e-nav", conduite: true } });
  expect(enNavigation.status()).toBe(200);
});

test("sorti du tracé, l'agent reçoit un nouvel itinéraire depuis sa position", async ({ page, context }) => {
  await commencerService(page);
  await page.getByRole("button", { name: /Ma tournée/ }).click();
  await page.getByRole("button", { name: /Proposer ma tournée/ }).click();
  await page.getByRole("button", { name: "Valider" }).click({ timeout: 30_000 });
  await page.getByRole("button", { name: "Démarrer" }).click();
  await page.getByRole("button", { name: "Partir" }).click();
  const nav = page.getByRole("dialog", { name: "Navigation de la tournée" });
  await expect(nav.getByText(/Partez|Tournez|Serrez|Continuez|Faites demi-tour/).first()).toBeVisible();

  // Le véhicule part à l'opposé, à environ 500 m du dépôt : plusieurs positions de suite loin du tracé.
  const reponse = page.waitForResponse((r) => r.url().endsWith("/api/itineraire"));
  // Elles continuent d'arriver pendant le changement d'itinéraire : aucune ne doit être comptée sur l'ancien tracé.
  for (let i = 0; i < 80; i++) {
    await context.setGeolocation({ longitude: 5.4405 - i * 0.000001, latitude: 43.5255 });
    await page.waitForTimeout(25);
  }
  const r = await reponse;
  expect(r.ok()).toBeTruthy();
  const { trace } = (await r.json()).data as { trace: [number, number][] };
  expect(trace[0][1]).toBeCloseTo(43.5255, 4); // repart de l'agent, pas du dépôt
  expect(trace.length).toBeGreaterThan(20); // par les rues
  await expect(nav.getByText(/Hors itinéraire|Nouvel itinéraire/)).toHaveCount(0);
  await expect(nav.getByText(/^\d+ arrêts?$/)).toBeVisible();
});

test("l'agent choisit son application GPS, et le téléphone la retient pour cet agent", async ({ page, context }) => {
  // Aucune vraie application ouverte pendant le test.
  await context.route(/waze\.com|google\.com|maps\.apple\.com/, (r) => r.fulfill({ body: "ok" }));
  await commencerService(page);
  await page.getByRole("button", { name: /Ma tournée/ }).click();
  await page.getByRole("button", { name: /Proposer ma tournée/ }).click();
  await page.getByRole("button", { name: "Valider" }).click({ timeout: 30_000 });
  await page.getByRole("button", { name: "Démarrer" }).click();
  await page.getByRole("button", { name: "Simuler la conduite" }).click();
  const nav = page.getByRole("dialog", { name: "Navigation de la tournée" });
  await nav.getByRole("button", { name: "Ouvrir dans" }).click();
  await expect(nav.getByRole("link", { name: "Google Maps" })).toHaveAttribute("href", /destination=43\.\d+%2C5\.\d+/);
  await expect(nav.getByRole("link", { name: "Plans" })).toBeVisible(); // iPhone
  await expect(nav.getByRole("link", { name: "Waze" })).toHaveAttribute("href", /^https:\/\/waze\.com\/ul\?ll=43\./);
  const onglet = context.waitForEvent("page");
  await nav.getByRole("link", { name: "Waze" }).click();
  await (await onglet).close();

  // On quitte, on revient : Waze est proposé directement, et on peut encore changer.
  await nav.getByRole("button", { name: "Quitter" }).click();
  await page.getByRole("button", { name: "Simuler la conduite" }).click();
  await expect(nav.getByRole("link", { name: "Waze" })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Ouvrir dans" })).toHaveCount(0);
  await nav.getByRole("button", { name: "Changer d'application GPS" }).click();
  await expect(nav.getByRole("link", { name: "Google Maps" })).toBeVisible();
});
