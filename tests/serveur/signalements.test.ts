import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { nettoyer, signalement } from "./outils";
import { base, schema } from "../../src/donnees/db";
import { changerStatut, confirmerType, recevoirSignalement } from "../../src/serveur/incidents";
import { listeIncidents } from "../../src/serveur/liste-incidents";

afterAll(nettoyer);
beforeEach(async () => {
  const db = await base();
  for (const t of [schema.notifications, schema.suivis, schema.evenements, schema.signalements, schema.incidents, schema.photos]) await db.delete(t);
});

const incidents = async () => (await base()).select().from(schema.incidents);

describe("réception des signalements", () => {
  test("cinq habitants signalent le même trou au même instant : un seul incident, cinq signalements", async () => {
    await Promise.all(Array.from({ length: 5 }, () => recevoirSignalement(signalement())));
    const liste = await incidents();
    expect(liste).toHaveLength(1);
    expect(liste[0].nbSignalements).toBe(5);
  });

  test("le même envoi reçu deux fois (réseau coupé avant la réponse) rend la même réponse, sans second compte", async () => {
    const envoi = signalement({ envoiId: randomUUID() });
    const [a, b] = [await recevoirSignalement(envoi), await recevoirSignalement(envoi)];
    expect(a.etat).toBe("enregistre");
    expect(b).toEqual(a);
    expect(await (await base()).select().from(schema.signalements)).toHaveLength(1);
  });

  test("un numéro d'envoi déjà pris par un autre navigateur ne révèle rien de son signalement", async () => {
    const envoiId = randomUUID();
    const a = await recevoirSignalement(signalement({ envoiId }));
    const b = await recevoirSignalement(signalement({ envoiId }));
    expect(b.etat).toBe("enregistre");
    if (a.etat === "enregistre" && b.etat === "enregistre") expect(b.suiviCode).not.toBe(a.suiviCode);
  });

  test("une panne au milieu n'enregistre rien à moitié", async () => {
    const db = await base();
    const { sql } = await import("drizzle-orm");
    await db.execute(sql`alter table evenements rename to evenements_en_panne`);
    try {
      await expect(recevoirSignalement(signalement())).rejects.toThrow();
    } finally {
      await db.execute(sql`alter table evenements_en_panne rename to evenements`);
    }
    expect(await incidents()).toHaveLength(0);
    expect(await db.select().from(schema.signalements)).toHaveLength(0);
    expect(await db.select().from(schema.suivis)).toHaveLength(0);
  });
});

describe("mise à jour des écrans", () => {
  test("sans changement, la liste n'est pas renvoyée", async () => {
    await recevoirSignalement(signalement());
    const { version } = await listeIncidents(null);
    expect((await listeIncidents(version)).inchange).toBe(true);
  });

  test("un type confirmé ou corrigé par l'habitant change la version vue par les agents", async () => {
    const premier = signalement();
    await recevoirSignalement(premier);
    const second = signalement();
    const r = await recevoirSignalement(second);
    if (r.etat !== "enregistre") throw new Error("signalement refusé");
    const { version } = await listeIncidents(null);
    await confirmerType(r.signalementId, second.navigateurId, "tags");
    expect((await listeIncidents(version)).inchange).toBe(false);
    const voirie = (await incidents()).find((i) => i.categorie === "voirie")!;
    expect(voirie.majLe).not.toBe(voirie.creeLe);
  });

  test("une modification horodatée avant la dernière connue est vue quand même", async () => {
    await recevoirSignalement(signalement());
    await recevoirSignalement(signalement({ position: [5.4574, 43.5317] }));
    const [a, b] = await incidents();
    const db = await base();
    await db.update(schema.incidents).set({ majLe: "2030-01-01T00:00:00Z" }).where(eq(schema.incidents.id, a.id));
    const { version } = await listeIncidents(null);
    await changerStatut(b.id, "pris_en_charge", "agent");
    expect((await listeIncidents(version)).inchange).toBe(false);
  });
});

test("deux agents ferment le même incident ensemble : l'habitant n'est prévenu qu'une fois", async () => {
  await recevoirSignalement(signalement());
  const [i] = await incidents();
  await Promise.allSettled([changerStatut(i.id, "resolu", "agent"), changerStatut(i.id, "resolu", "agent")]);
  expect(await (await base()).select().from(schema.notifications)).toHaveLength(1);
  vi.restoreAllMocks();
});
