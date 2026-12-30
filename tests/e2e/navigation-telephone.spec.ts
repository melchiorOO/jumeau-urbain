import { expect, test } from "@playwright/test";
import { connecter, session } from "./outils";

test("navigation : la tournée validée se conduit en vue véhicule, d'arrêt en arrêt", async ({ page }) => {
  test.setTimeout(240_000); // la conduite simulée va jusqu'au premier arrêt, parfois à 2 km
  await page.goto("/agent");
  await connecter(page, "agent");
  await page.getByRole("button", { name: /Ma tournée/ }).click();
  // Une tournée validée, sinon on la propose puis on la valide.
  await expect(page.getByRole("button", { name: /Proposer ma tournée|Simuler la conduite|Valider/ }).first()).toBeVisible({ timeout: 30_000 });
  // Le bouton « Proposer » peut s'afficher un instant avant que la tournée déjà validée n'arrive : clic tenté, sans insister.
  const proposer = page.getByRole("button", { name: /Proposer ma tournée/ });
  if (await proposer.isVisible()) await proposer.click({ timeout: 5_000 }).catch(() => undefined);
  const valider = page.getByRole("button", { name: "Valider" });
  if (await valider.waitFor({ timeout: 15_000 }).then(() => true, () => false)) await valider.click();
  await expect(page.getByRole("button", { name: "Simuler la conduite" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Simuler la conduite" }).click();

  const nav = page.getByRole("dialog", { name: "Navigation de la tournée" });
  await expect(nav).toBeVisible();
  await expect(nav.getByText(/Partez|Tournez|Serrez|Continuez|Faites demi-tour/).first()).toBeVisible();
  await expect(nav.getByText("Arrivée prévue")).toBeVisible();
  await expect(nav.getByText(/km\/h/)).toBeVisible();

  // Le véhicule simulé s'arrête au premier arrêt.
  await expect(nav.getByText(/Vous êtes arrivé · arrêt 1 sur/)).toBeVisible({ timeout: 200_000 });
  await nav.getByRole("button", { name: "Arrêt suivant" }).click();
  await expect(nav.getByText("Arrivée prévue")).toBeVisible();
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
