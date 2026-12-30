import { expect, test } from "@playwright/test";
import { commencerService, connecter, connecterParCode, demoNeuve, glisser } from "./outils";

test.beforeEach(({ request }) => demoNeuve(request));

const simulerTrajet = async (page: import("@playwright/test").Page) => {
  await page.getByRole("button", { name: /prendre une tournée ou à la main/i }).click();
  await page.getByRole("button", { name: "Simuler un trajet" }).click();
  await expect(page.getByRole("button", { name: "Toujours là" })).toBeVisible({ timeout: 60_000 });
};

test("au lancement : seulement « Start My Shift », et il faut glisser jusqu'au bout", async ({ page }) => {
  await page.goto("/agent");
  await connecterParCode(page, "agent");
  await expect(page.getByText("Start My Shift").first()).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Menu agent" })).toHaveCount(0);
  await glisser(page, 0.6);
  await page.waitForTimeout(600);
  await expect(page.getByRole("navigation", { name: "Menu agent" })).toHaveCount(0);
  await glisser(page);
  await expect(page.getByRole("navigation", { name: "Menu agent" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Autour de moi/ })).toHaveCount(0);
});

test("« Start My Shift » se fait aussi au clavier", async ({ page }) => {
  await page.goto("/agent");
  await connecter(page, "agent");
  await page.getByRole("button", { name: /Start My Shift/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("navigation", { name: "Menu agent" })).toBeVisible();
});

test("question au passage : nom de l'incident, « Toujours là » et « Plus là », aucun message après", async ({ page }) => {
  await commencerService(page);
  await simulerTrajet(page);
  await expect(page.getByRole("button", { name: "Plus là" })).toBeVisible();
  await expect(page.getByText(/Toujours là\s\?|mètres de vous|trajet simulé/i)).toHaveCount(0);
  await page.getByRole("button", { name: "Toujours là" }).click();
  await expect(page.getByText(/Merci|c'est noté/)).toHaveCount(0);
});

test("sans réseau, la réponse de l'agent est gardée puis envoyée au retour du réseau", async ({ page, context }) => {
  await commencerService(page);
  await simulerTrajet(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Plus là" }).click();
  await expect(page.getByText(/en attente de réseau/)).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText(/envoyée\(s\) au retour du réseau/)).toBeVisible({ timeout: 15_000 });
});

test("sur place : la fiche s'ouvre, l'agent décrit le vrai problème, puis répare avec photo et commentaire", async ({ page }) => {
  await commencerService(page);
  await page.getByRole("button", { name: /Ma tournée/ }).click();
  await page.getByRole("button", { name: /Proposer ma tournée/ }).click();
  await expect(page.getByText(/\d+ arrêts?$/).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/\d\s?km|évités|Non retenus|à vérifier/i)).toHaveCount(0);
  await page.getByRole("button", { name: "Valider" }).click();
  await page.getByRole("button", { name: "Je suis sur place" }).first().click();

  const historique = page.getByText("Au même endroit").or(page.getByText(/signalé/));
  await expect(page.getByRole("heading", { name: "Historique" })).toBeVisible();
  await expect(historique.first()).toBeHidden();
  await page.getByRole("heading", { name: "Historique" }).click();
  await expect(historique.first()).toBeVisible();

  await page.getByRole("button", { name: "Corriger", exact: true }).click();
  await page.getByLabel("Quel est le vrai problème ?").fill("la bouche d'égout est bancale");
  await page.getByRole("button", { name: "Corriger la fiche" }).click();
  await expect(page.getByText(/Fiche corrigée/)).toBeVisible();
  await expect(page.getByText("Analyse simulée, sans IA")).toBeVisible();

  await page.getByRole("button", { name: "Réparer (photo)" }).click();
  const ecran = page.getByRole("dialog", { name: "Réparer le problème" });
  await ecran.locator('input[type="file"]').last().setInputFiles("public/icone-512.png");
  await expect(ecran.getByAltText("Photo de la réparation")).toBeVisible({ timeout: 30_000 });
  await ecran.getByRole("textbox").fill("rescellée");
  await glisser(page);
  await expect(ecran).toBeHidden({ timeout: 15_000 });
  await expect(page.getByAltText("Photo après réparation")).toBeVisible();
});
