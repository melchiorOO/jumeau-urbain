import { eq } from "drizzle-orm";
import { afterAll, beforeEach, expect, test } from "vitest";
import { nettoyer, signalement } from "./outils";
import { base, schema } from "../../src/donnees/db";
import type { ResultatTournee } from "../../src/domaine/tournee";
import { changerStatut, recevoirSignalement } from "../../src/serveur/incidents";
import { lireTournee, modifier, proposer, refuser, terminer, valider } from "../../src/serveur/tournees";

const demande = { equipe: "Équipe 1", heureDebut: "08:00", dureeMin: 150, categories: null, depot: null };

afterAll(nettoyer);
beforeEach(async () => {
  const db = await base();
  for (const t of [schema.notifications, schema.suivis, schema.evenements, schema.signalements, schema.incidents, schema.tournees, schema.decisions]) await db.delete(t);
  await recevoirSignalement(signalement());
  await recevoirSignalement(signalement({ position: [5.4524, 43.5277] }));
});

const statuts = async () => (await (await base()).select().from(schema.incidents)).map((i) => i.statut).sort();
const arrets = async (id: string) => ((await lireTournee(id)).actuelle as ResultatTournee).arrets.map((a) => a.incidentId);

test("une tournée refusée ou terminée ne peut plus être validée", async () => {
  const { id } = await proposer(demande);
  await refuser(id, "mairie", null);
  await expect(valider(id, "mairie", null)).rejects.toMatchObject({ status: 409 });
  expect(await statuts()).toEqual(["nouveau", "nouveau"]);
});

test("valider deux fois (double appui) ne compte qu'une décision et une notification par habitant", async () => {
  const { id } = await proposer(demande);
  await Promise.all([valider(id, "mairie", null), valider(id, "mairie", null)]);
  const db = await base();
  expect(await db.select().from(schema.decisions)).toHaveLength(1);
  expect(await db.select().from(schema.notifications)).toHaveLength(2);
  expect(await statuts()).toEqual(["planifie", "planifie"]);
});

test("deux tournées avec les mêmes incidents : une seule est validée", async () => {
  const [a, b] = [await proposer(demande), await proposer(demande)];
  const r = await Promise.allSettled([valider(a.id, "mairie", null), valider(b.id, "mairie", null)]);
  expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  expect(r.find((x) => x.status === "rejected")).toMatchObject({ reason: { status: 409 } });
});

test("retirer un arrêt d'une tournée validée le rend disponible, le remettre le replanifie", async () => {
  const { id } = await proposer(demande);
  await valider(id, "mairie", null);
  const ordre = await arrets(id);
  await modifier(id, ordre.slice(0, 1), "mairie");
  expect(await statuts()).toEqual(["nouveau", "planifie"]);
  await modifier(id, ordre, "mairie");
  expect(await statuts()).toEqual(["planifie", "planifie"]);
});

test("terminer remet à faire ce qui ne l'est pas, et une tournée terminée ne se modifie plus", async () => {
  const { id } = await proposer(demande);
  await valider(id, "mairie", null);
  const [fait] = await arrets(id);
  await changerStatut(fait, "resolu", "agent");
  expect(await terminer(id, "agent")).toEqual({ faites: 1, restantes: 1 });
  expect(await statuts()).toEqual(["nouveau", "resolu"]);
  await expect(modifier(id, [fait], "agent")).rejects.toMatchObject({ status: 409 });
  expect((await (await base()).select().from(schema.tournees).where(eq(schema.tournees.id, id)))[0].statut).toBe("terminee");
});
