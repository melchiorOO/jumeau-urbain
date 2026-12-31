import { expect, test, type Page } from "@playwright/test";
import { connecter, connecterParCode, demoNeuve, session } from "./outils";

test.beforeEach(({ request }) => demoNeuve(request));

const menu = (page: Page) => page.getByRole("navigation", { name: /Sections de l'espace mairie/ });

test("ce matin : la liste ordonnée avec ses raisons ; l'historique en dernier ; filtres dans les demandes", async ({ page }) => {
  await page.goto("/mairie");
  await connecterParCode(page, "mairie");
  await expect(menu(page).getByRole("button")).toHaveText([/Ce matin/, /Demandes/, /Tournées/, /À refaire/, /Preuves/, /Historique/]);
  await expect(page.locator("dl > div").filter({ hasText: "Problèmes" })).toContainText("5");
  const liste = page.getByRole("list", { name: "Liste du matin" }).getByRole("listitem");
  await expect(liste.filter({ hasText: "Grosse branche tombée" })).toContainText(/Danger élevé/);
  await expect(page.getByRole("region", { name: "Danger, mais pas pour vos agents" })).toContainText(/fuite d.eau.*Transmis \(simulé\)/);
  await menu(page).getByRole("button", { name: "Demandes" }).click();
  const filtres = page.getByRole("radiogroup", { name: "Incidents affichés" });
  await expect(filtres.getByRole("radio")).toHaveText(["Ouverts", "À vérifier", "Tous"]);
  const zoom = (await page.locator(".maplibregl-ctrl-zoom-out").boundingBox())!;
  expect((await filtres.boundingBox())!.y).toBeGreaterThan(zoom.y + zoom.height);
  await menu(page).getByRole("button", { name: "Historique" }).click();
  await expect(page.getByRole("heading", { name: "Historique" })).toBeVisible();
});

test("import : aperçu et rejeu, puis ajout, puis la liste du matin change ; un second import n'ajoute rien", async ({ page }) => {
  await page.goto("/mairie#demandes");
  await connecter(page, "mairie");
  const importer = async () => {
    await page.getByRole("button", { name: /Essayer avec un exemple/ }).click();
    await expect(page.getByText("Exemple inventé, dans de vraies rues")).toBeVisible();
    await expect(page.getByRole("row", { name: /Place moyenne d'un danger/ })).toBeVisible();
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  };
  await importer();
  await expect(page.getByText(/^\d+ demandes ajoutées\.$/)).toBeVisible({ timeout: 60_000 });
  await importer();
  await expect(page.getByText(/^0 demande ajoutée, \d+ déjà connues\.$/)).toBeVisible({ timeout: 60_000 });
  await menu(page).getByRole("button", { name: "Ce matin" }).click();
  const liste = page.getByRole("list", { name: "Liste du matin" }).getByRole("listitem");
  await expect(liste).toHaveCount(10, { timeout: 30_000 });
  await expect(liste.first()).toContainText("Danger");
});

test("import : courriels collés, l'expéditeur n'est pas gardé, une rue inconnue est dite", async ({ page }) => {
  await page.goto("/mairie#demandes");
  await connecter(page, "mairie");
  await page.getByText("Ou coller des courriels").click();
  await page.getByLabel("Courriels ou demandes").fill("De : Zoé Test <zoe@test.example>\nObjet : Trou\nUn trou au 12 cours Mirabeau\n\nDe : Zoé Test <zoe@test.example>\nObjet : Tag\nUn tag rue Qui N'Existe Pas");
  await page.getByRole("button", { name: "Lire ces demandes" }).click();
  await expect(page.getByRole("heading", { name: "2 demandes lues" })).toBeVisible();
  await page.getByText(/1 sans rue reconnue/).click();
  await expect(page.getByText(/Qui N'Existe Pas/).last()).toBeVisible();
  await expect(page.getByText(/Zoé/)).toHaveCount(0);
});

test("à refaire : la rue rebouchée quatre fois, les coûts de la mairie, puis sa décision", async ({ page }) => {
  await page.goto("/mairie#refaire");
  await connecter(page, "mairie");
  await expect(page.getByText("4 réparations du même type")).toBeVisible();
  await page.getByText("Vos coûts, pour comparer").click();
  await page.getByLabel("Une réparation (€)").fill("300");
  await page.getByLabel("Une réfection de rue (€)").fill("1000");
  await page.getByRole("button", { name: "Comparer" }).click();
  await expect(page.getByText(/Déjà 1200 € dépensés/)).toBeVisible();
  await page.getByRole("button", { name: "Étudier" }).click();
  await expect(page.getByText("Réfection à étudier")).toBeVisible();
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

test("catégories puis fiche : gravité, priorité expliquée, source de l'analyse, historique repliés", async ({ page }) => {
  await page.goto("/mairie#demandes");
  await connecter(page, "mairie");
  await page.getByRole("region", { name: "Nid-de-poule" }).getByRole("button").first().click();
  await expect(page.getByText("Priorité", { exact: true })).toBeVisible();
  await expect(page.getByText(/Organisme\s:/)).toBeHidden();
  await page.getByRole("heading", { name: "Pourquoi cette priorité" }).click();
  await expect(page.getByText(/Organisme\s:/)).toBeVisible();
  await expect(page.getByText(/Analyse\s:/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Historique" })).toBeVisible();
});

test("preuves : rejeu de Paris et ses limites, mode de l'IA, garde-fous et fiabilité mesurée sur le terrain seulement", async ({ page }) => {
  await page.goto("/mairie#preuves");
  await connecter(page, "mairie");
  await expect(page.getByText(/vraies demandes d.habitants de Paris/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ce que ce calcul ne prouve pas" })).toBeVisible();
  await expect(page.getByText(/Mode\s: Simulation/)).toBeVisible();
  await expect(page.getByText(/Garde-fous/)).toBeVisible();
  await expect(page.getByText(/Bien classés du premier coup/)).toBeVisible();
  await expect(page.getByText(/données de démonstration ne comptent pas/)).toBeVisible();
});
