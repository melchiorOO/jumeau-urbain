import { afterAll, beforeEach, expect, test } from "vitest";
import { nettoyer } from "./outils";
import { base, schema } from "../../src/donnees/db";
import { chargerDemo, viderDemo } from "../../src/donnees/demo";
import { lireDemandes } from "../../src/domaine/import-demandes";
import { apercuDemandes, exempleDeLaVille, importerDemandes } from "../../src/serveur/demandes";
import { listeDuMatin } from "../../src/serveur/matin";
import { propositions } from "../../src/serveur/propositions";
import { ville } from "../../src/serveur/ville";

afterAll(nettoyer);
beforeEach(async () => { await viderDemo(await base(), true); });
const incidents = async () => (await base()).select().from(schema.incidents);

test("l'aperçu n'enregistre rien ; l'import regroupe les doublons et ne compte jamais deux fois", async () => {
  const demandes = lireDemandes("Un trou au 12 cours Mirabeau\nGros trou 12 cours Mirabeau\nTag 40 cours Mirabeau\nTapage au 3 cours Mirabeau\nTrou rue Inconnue Au Bataillon");
  const a = await apercuDemandes(demandes);
  expect(a).toMatchObject({ recues: 5, ouvertes: 3, dejaTraitees: 0 });
  expect(a.police).toEqual(["Tapage au 3 cours Mirabeau"]);
  expect(a.nonLocalisees).toHaveLength(1);
  expect(await incidents()).toHaveLength(0);
  // La date absente devient celle de l'import : le second import garde pourtant le même numéro.
  expect(await importerDemandes(demandes, false)).toMatchObject({ ajoutees: 3, deja: 0 });
  expect(await importerDemandes(demandes, false)).toMatchObject({ ajoutees: 0, deja: 3 });
  const l = await incidents();
  expect(l.map((i) => i.nbSignalements).sort()).toEqual([1, 2]);
  expect(l.every((i) => i.origine === "import")).toBe(true);
});

test("l'exemple : dangers en tête de liste, chaque arrêt a une raison, et des rues à refaire", async () => {
  const demandes = lireDemandes(await exempleDeLaVille());
  const a = await apercuDemandes(demandes);
  expect(a.nonLocalisees).toEqual([]);
  expect(a.police).toEqual([]);
  expect(a.rejeu!.rangDangerMiciud!).toBeLessThan(a.rejeu!.rangDangerArrivee!);
  await importerDemandes(demandes, true);
  const m = await listeDuMatin();
  expect(m.lignes).toHaveLength(10);
  expect(m.lignes[0].motif).toBe("danger");
  expect(m.lignes.every((l) => l.raison.length > 5)).toBe(true);
  expect((await propositions()).annee.length).toBeGreaterThanOrEqual(2);
}, 60_000);

test("la démo : une rue à refaire ; la vider garde les demandes importées", async () => {
  const db = await base();
  await chargerDemo(db, await ville());
  expect((await propositions()).annee).toHaveLength(1);
  // Aucun incident ouvert ne disparaît de la liste du matin : ici, la fuite d'eau est pour un autre organisme.
  const m = await listeDuMatin();
  expect(m.lignes.length + m.ailleurs.length + m.astreinte.length + m.aClasser + m.enAttente + m.dejaConfies).toBe(5);
  expect(m.enAttente).toBe(0);
  expect(m.ailleurs.length).toBeGreaterThan(0);
  await importerDemandes(lireDemandes("Tag 40 cours Mirabeau"), false);
  await viderDemo(db);
  expect((await incidents()).map((i) => i.origine)).toEqual(["import"]);
});
