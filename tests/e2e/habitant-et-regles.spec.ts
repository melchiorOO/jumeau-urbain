import { expect, test } from "@playwright/test";
import { glisser, session, signaler } from "./outils";

test("l'habitant signale en 3 étapes, sans jamais voir la gravité", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ longitude: 5.4501, latitude: 43.5262 });
  await page.goto("/signaler");
  await page.getByRole("button", { name: /photo d'exemple/ }).click();
  await page.getByRole("button", { name: /Nid-de-poule/ }).click();
  // Un glissement incomplet n'envoie rien.
  let envois = 0;
  page.on("request", (r) => { if (r.method() === "POST" && r.url().endsWith("/api/signalements")) envois++; });
  await expect(page.getByText("Glisser pour signaler").first()).toBeVisible();
  await glisser(page, 0.7);
  await page.waitForTimeout(600);
  expect(envois).toBe(0);
  await glisser(page);
  await expect(page.getByText(/On a compris/)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Analyse simulée", { exact: false })).toBeVisible();
  await expect(page.getByText(/gravité/i)).toHaveCount(0);
  await page.getByRole("button", { name: "Oui" }).click();
  await expect(page.getByText("Merci, votre signalement est enregistré.")).toBeVisible();
  await expect(page.getByText(/gravité|priorité|score/i)).toHaveCount(0);
  await page.getByRole("link", { name: /Voir le suivi/ }).click();
  await expect(page).toHaveURL(/\/suivi\//);
});

test("la réponse à l'habitant ne contient ni gravité ni score", async ({ request }) => {
  const r = await signaler(request, { navigateurId: "e2e-nav-reponse-0001", position: [5.4431, 43.5301] });
  expect(r.etat).toBe("enregistre");
  expect(JSON.stringify(r)).not.toMatch(/gravite|score|explication/);
});

test("droits : pas de carte sans code, l'agent n'a pas accès aux décisions de la mairie", async ({ request }) => {
  expect((await request.get("/api/incidents")).status()).toBe(401);
  expect((await request.get("/api/decisions")).status()).toBe(401);
  expect((await request.get("/api/agents")).status()).toBe(401);
  await session(request, "agent");
  expect((await request.get("/api/incidents")).status()).toBe(200);
  // L'agent voit les noms, jamais les emplois du temps des collègues ; assistant et distribution sont à la mairie.
  expect(JSON.stringify(await (await request.get("/api/agents")).json())).not.toMatch(/horaires|activites/);
  expect((await request.post("/api/assistant", { data: { question: "Qui est disponible ?" } })).status()).toBe(403);
  expect((await request.post("/api/tournees/distribuer", { data: { jour: "2027-01-07", agentIds: null } })).status()).toBe(403);
  expect((await request.get("/api/decisions")).status()).toBe(403);
  expect((await request.get("/api/rejetes")).status()).toBe(403);
  expect((await request.get("/api/ia")).status()).toBe(403);
  expect((await request.post("/api/demo", { data: { action: "charger" } })).status()).toBe(403);
});

test("règle des 24 h : le même navigateur ne resignale pas le même incident, un autre habitant si", async ({ request }) => {
  const position: [number, number] = [5.4389, 43.5276];
  const a = await signaler(request, { navigateurId: "e2e-nav-24h-aaaa", position });
  expect(a.etat).toBe("enregistre");
  const encore = await signaler(request, { navigateurId: "e2e-nav-24h-aaaa", position: [position[0] + 0.00005, position[1]] });
  expect(encore.etat).toBe("deja_signale");
  // Un autre problème, ailleurs, passe sans attendre.
  const autre = await signaler(request, { navigateurId: "e2e-nav-24h-aaaa", position: [5.4552, 43.5321], exempleId: "exemple-poubelle" });
  expect(autre.etat).toBe("enregistre");
  // Un autre habitant au même endroit : doublon regroupé, sans le lui dire.
  const b = await signaler(request, { navigateurId: "e2e-nav-24h-bbbb", position: [position[0] + 0.0001, position[1]] });
  expect(b.etat).toBe("enregistre");
  expect(JSON.stringify(b)).not.toMatch(/déjà|doublon/i);
  await session(request, "agent");
  const liste = (await (await request.get("/api/incidents")).json()).data.incidents as { position: [number, number]; nbSignalements: number; categorie: string }[];
  const proche = liste.filter((i) => i.categorie === "voirie" && Math.abs(i.position[0] - position[0]) < 0.0004 && Math.abs(i.position[1] - position[1]) < 0.0003);
  expect(proche).toHaveLength(1);
  expect(proche[0].nbSignalements).toBe(2);
});

test("floutage : le détecteur de visages tourne sur le téléphone avant l'envoi", async ({ page }) => {
  await page.goto("/signaler");
  await page.locator('input[type="file"]').last().setInputFiles("public/icone-512.png");
  await expect(page.getByText(/Aucun visage repéré|visage\(s\) flouté\(s\)/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/Floutage automatique indisponible/)).toHaveCount(0);
  await page.getByRole("button", { name: /Masquer une zone/ }).click();
  await expect(page.getByRole("dialog", { name: /Masquer une zone/ })).toBeVisible();
  await page.getByRole("button", { name: "Terminé" }).click();
  await expect(page.getByRole("dialog", { name: /Masquer une zone/ })).toHaveCount(0);
});
