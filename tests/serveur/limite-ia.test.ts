// Limite d'analyses par jour : la photo ne part plus, le signalement reste.
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { nettoyer, signalement } from "./outils";
import { eq } from "drizzle-orm";
import { base, schema } from "../../src/donnees/db";
import { reglagesIa } from "../../src/config/reglages";
import { limiteParJour, reserverAnalyse } from "../../src/serveur/limite-ia";
import { recevoirSignalement } from "../../src/serveur/incidents";

afterAll(nettoyer);
beforeEach(async () => {
  const db = await base();
  for (const t of [schema.reglages, schema.suivis, schema.evenements, schema.signalements, schema.incidents, schema.photos]) await db.delete(t);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const midi = new Date("2027-01-07T11:00:00Z");

describe("places du jour", () => {
  test("dix envois au même instant, trois places : trois passent", async () => {
    const r = await Promise.all(Array.from({ length: 10 }, () => reserverAnalyse(midi, 3)));
    expect(r.filter(Boolean)).toHaveLength(3);
  });

  test("le compte repart à minuit, heure de Paris", async () => {
    expect(await reserverAnalyse(new Date("2027-01-07T22:30:00Z"), 1)).toBe(true);
    expect(await reserverAnalyse(new Date("2027-01-07T22:59:00Z"), 1)).toBe(false);
    expect(await reserverAnalyse(new Date("2027-01-07T23:01:00Z"), 1)).toBe(true);
  });

  test("réglage de l'hébergeur : un nombre, sinon la valeur du projet ; 0 coupe l'IA", async () => {
    expect(limiteParJour("50")).toBe(50);
    expect(limiteParJour("0")).toBe(0);
    for (const x of ["", undefined, "beaucoup", "-3"]) expect(limiteParJour(x)).toBe(reglagesIa.analysesParJour);
    expect(await reserverAnalyse(midi, 0)).toBe(false);
  });
});

test("limite atteinte : plus aucun envoi à l'IA, les signalements sont gardés « à vérifier »", async () => {
  vi.stubEnv("IA_FOURNISSEUR", "mistral");
  vi.stubEnv("MISTRAL_API_KEY", "cle-de-test");
  vi.stubEnv("MISTRAL_MODELE", "modele-de-test");
  vi.stubEnv("IA_LIMITE_PAR_JOUR", "1");
  const reponse = { valide: true, motif_rejet: null, categorie: "voirie", description: "Nid-de-poule", gravite: 3, raison_gravite: "Trou", confiance: 0.9 };
  const appel = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reponse) } }] })));
  vi.stubGlobal("fetch", appel);
  const photo = { exempleId: null, photoBase64: "AAAA", mime: "image/jpeg", texte: "trou dans la chaussée" };
  // Une photo d'exemple ne part pas à l'IA : elle ne prend pas de place.
  await recevoirSignalement(signalement({ position: [5.44, 43.52] }));
  await recevoirSignalement(signalement(photo));
  const r = await recevoirSignalement(signalement({ ...photo, position: [5.46, 43.54] }));
  expect(appel).toHaveBeenCalledTimes(1);
  if (r.etat !== "enregistre") throw new Error(r.etat);
  const [s] = await (await base()).select().from(schema.signalements).where(eq(schema.signalements.id, r.signalementId));
  expect(s.traitement).toBe("a_verifier");
  expect(s.photoId).not.toBeNull();
  expect((s.reponseIa as { erreur: string }).erreur).toMatch(/limite d'analyses du jour/);
});
