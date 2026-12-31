// La position peut arriver après que l'habitant a modifié son brouillon : elle ne doit rien écraser.
import { expect, test } from "@playwright/test";

test("une position qui arrive tard garde ce que l'habitant a fait entre-temps", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (succes) => {
      (window as unknown as { repondre: () => void }).repondre = () => succes({ coords: { longitude: 5.4474, latitude: 43.5297 } } as GeolocationPosition);
    };
  });
  await page.goto("/signaler");
  await page.getByRole("button", { name: /exemple/i }).first().click();
  await page.locator("button.carte").first().click();
  const texte = page.getByLabel(/En deux ou trois mots/);
  await texte.fill("texte ajouté pendant la recherche");
  await page.evaluate(() => (window as unknown as { repondre: () => void }).repondre());
  await expect(page.getByText("Déplacez le repère si besoin.")).toBeVisible();
  await expect(texte).toHaveValue("texte ajouté pendant la recherche");

  // Brouillon effacé puis réponse en retard : il ne revient pas.
  await page.getByRole("button", { name: /Recommencer/ }).click();
  await page.evaluate(() => (window as unknown as { repondre: () => void }).repondre());
  await expect.poll(() => page.evaluate(() => Object.values(localStorage).some((v) => v.includes("apercu")))).toBe(false);
});
