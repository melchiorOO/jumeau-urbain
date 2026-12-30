import { expect, test, type Page } from "@playwright/test";
import { connecter, connecterParCode, demoNeuve, session } from "./outils";

test.beforeEach(({ request }) => demoNeuve(request));

const menu = (page: Page) => page.getByRole("navigation", { name: /Sections de l'espace mairie/ });

test("le menu a cinq onglets, l'historique en dernier ; le jumeau : statistiques et filtres", async ({ page }) => {
  await page.goto("/mairie");
  await connecterParCode(page, "mairie");
  await expect(menu(page).getByRole("button")).toHaveText([/Jumeau/, /Catégories/, /Agents/, /Tournées/, /Historique/]);
  const ouverts = page.locator("dl > div").filter({ hasText: "Ouverts" });
  await expect(ouverts).toContainText("5");
  const filtres = page.getByRole("radiogroup", { name: "Incidents affichés" });
  await expect(filtres.getByRole("radio")).toHaveText(["Ouverts", "À vérifier", "Tous"]);
  const zoom = (await page.locator(".maplibregl-ctrl-zoom-out").boundingBox())!;
  expect((await filtres.boundingBox())!.y).toBeGreaterThan(zoom.y + zoom.height);
  await filtres.getByRole("radio", { name: "À vérifier" }).click();
  await expect(page.getByRole("heading", { name: /Par catégorie/ })).toContainText("à vérifier");
  await menu(page).getByRole("button", { name: "Historique" }).click();
  await expect(page.getByRole("heading", { name: "Historique" })).toBeVisible();
});

test("agents : six branches sans carte, la mairie ajoute une activité ponctuelle puis la retire", async ({ page }) => {
  await page.goto("/mairie#agents");
  await connecter(page, "mairie");
  const titre = `Montage du marché de Noël ${Date.now()}`; // unique : la démo rechargée ne touche pas aux emplois du temps
  const branches = page.getByRole("button", { name: /^Agent \d/ });
  await expect(branches).toHaveCount(6);
  await expect(page.locator(".maplibregl-canvas")).toBeHidden();
  await branches.nth(1).click();
  const detail = page.locator("#branche-agent");
  await expect(detail.getByText("Nettoyage après le marché").first()).toBeVisible();
  await detail.getByText("Une seule fois").click();
  await detail.getByLabel("Activité", { exact: true }).fill(titre);
  await detail.getByLabel("Date").fill("2027-11-20");
  await detail.getByRole("button", { name: "Ajouter" }).dblclick();
  await expect(detail.getByText(titre)).toHaveCount(1); // un double clic n'ajoute qu'une fois
  await detail.getByRole("button", { name: `Retirer « ${titre} »` }).click();
  await expect(detail.getByText(titre)).toHaveCount(0);
});

test("tournées : proposées selon les emplois du temps, validées, suivies au tableau de bord", async ({ page }) => {
  await page.goto("/mairie#tournees");
  await connecter(page, "mairie");
  await expect(page.getByText(/adresse à définir/)).toBeVisible();
  await page.getByLabel("Jour").fill("2027-01-06"); // un mercredi : l'agent 2 ne travaille pas
  await page.getByRole("button", { name: "Proposer les tournées" }).click();
  await expect(page.getByText(/Agent 2\s: ne travaille pas le mercredi/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/\d\s?km\b|évités/)).toHaveCount(0);
  await page.getByRole("button", { name: /Tout valider/ }).click();
  const tableau = page.getByRole("table");
  await expect(tableau.getByText("En cours").first()).toBeVisible();
  await expect(tableau.getByText("À valider")).toHaveCount(0);
  await tableau.getByRole("button").first().click();
  await expect(page.getByText(/Tournée validée/)).toBeVisible();
});

test("tâches : seules les validées sont faites, les autres restent ouvertes et redistribuables", async ({ request }) => {
  await session(request, "mairie");
  const poster = async (url: string, data: object, methode: "post" | "patch" = "post") => {
    const r = await request[methode](url, { data });
    expect(r.ok(), await r.text()).toBeTruthy();
    return (await r.json()).data;
  };
  const jour = "2027-01-06";
  const agents = (await (await request.get("/api/agents?noms")).json()).data as { id: string }[];
  await poster("/api/tournees/distribuer", { jour, agentIds: [agents[0].id] });
  const [t] = (await (await request.get("/api/tournees")).json()).data as { id: string; actuelle: { arrets: { incidentId: string }[] } }[];
  const ids = t.actuelle.arrets.map((a) => a.incidentId);
  expect(ids.length).toBeGreaterThan(1);
  await poster(`/api/tournees/${t.id}`, { action: "valider", raison: null }, "patch");
  await poster(`/api/tournees/${t.id}`, { action: "tache", incidentId: ids[0], faite: true }, "patch");
  await poster(`/api/tournees/${t.id}`, { action: "terminer" }, "patch");
  const incidents = (await (await request.get("/api/incidents")).json()).data.incidents as { id: string; statut: string }[];
  const statut = (id: string) => incidents.find((i) => i.id === id)!.statut;
  expect(["resolu", "peut_etre_repare"]).toContain(statut(ids[0]));
  for (const id of ids.slice(1)) expect(["resolu", "peut_etre_repare", "rejete"]).not.toContain(statut(id));
  const suite = await poster("/api/tournees/distribuer", { jour, agentIds: null });
  expect(suite.distribues).toBe(ids.length - 1);
});

test("assistant : répond avec les données, ouvre l'incident, et dit quand il ne sait pas", async ({ page }) => {
  await page.goto("/mairie");
  await connecter(page, "mairie");
  await page.getByRole("button", { name: "Assistant" }).click();
  const a = page.getByRole("dialog", { name: "Assistant" });
  await expect(a.getByText(/Simulé/)).toBeVisible();
  const demander = async (q: string) => {
    await a.getByLabel("Votre question").fill(q);
    await a.getByRole("button", { name: "Envoyer la question" }).click();
  };
  await demander("Qui est disponible samedi matin ?");
  await expect(a.getByText(/agents? disponibles?/)).toBeVisible();
  await demander("Quel est le budget voirie ?");
  await expect(a.getByText(/Je n'ai pas cette information/)).toBeVisible();
  await demander("Quels nids-de-poule sont encore ouverts ?");
  await a.getByRole("button", { name: /Nid-de-poule,/ }).click();
  await expect(page.getByRole("heading", { name: "Nid-de-poule" })).toBeVisible();
});

test("catégories puis fiche : gravité, priorité expliquée, source de l'analyse, historique repliés", async ({ page }) => {
  await page.goto("/mairie#categories");
  await connecter(page, "mairie");
  await page.getByRole("region", { name: "Nid-de-poule" }).getByRole("button").first().click();
  await expect(page.getByText("Priorité", { exact: true })).toBeVisible();
  await expect(page.getByText(/Organisme\s:/)).toBeHidden();
  await page.getByRole("heading", { name: "Pourquoi cette priorité" }).click();
  await expect(page.getByText(/Organisme\s:/)).toBeVisible();
  await expect(page.getByText(/Analyse\s:/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Historique" })).toBeVisible();
});

test("impact : mode de l'IA, garde-fous et fiabilité mesurée sur le terrain seulement", async ({ page }) => {
  await page.goto("/mairie#impact");
  await connecter(page, "mairie");
  await expect(page.getByText(/Mode\s: Simulation/)).toBeVisible();
  await expect(page.getByText(/Garde-fous/)).toBeVisible();
  await expect(page.getByText(/Bien classés du premier coup/)).toBeVisible();
  await expect(page.getByText(/données de démonstration ne comptent pas/)).toBeVisible();
});
