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
