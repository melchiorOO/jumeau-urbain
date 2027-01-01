import { eq } from "drizzle-orm";
import { afterAll, beforeEach, expect, test } from "vitest";
import { nettoyer, signalement } from "./outils";
import { base, schema } from "../../src/donnees/db";
import type { ResultatTournee } from "../../src/domaine/tournee";
import { viderDemo } from "../../src/donnees/demo";
import { changerStatut, confirmerType, recevoirSignalement } from "../../src/serveur/incidents";
import { lireTournee, modifier, proposer, refuser, terminer, tourneeAutorisee, tourneeDuJour, valider } from "../../src/serveur/tournees";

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

const creerTournee = async (agentId: string, incidentIds: string[]) => {
  const { id } = await proposer(demande);
  await (await base()).update(schema.tournees).set({ agentId }).where(eq(schema.tournees.id, id));
  await modifier(id, incidentIds, "mairie");
  return id;
};

test("un agent n'atteint pas la tournée d'un autre, et la sienne n'est pas masquée par celles des autres", async () => {
  const [a, b] = (await (await base()).select().from(schema.incidents)).map((i) => i.id);
  const t1 = await creerTournee("agent-1", [a]);
  await valider(t1, "mairie", null);
  const t2 = await creerTournee("agent-2", [b]);
  await valider(t2, "mairie", null);
  const agent2 = { role: "agent" as const, agentId: "agent-2", id: "s", exp: 0 };
  await expect(tourneeAutorisee(agent2, t1)).rejects.toMatchObject({ status: 403 });
  expect((await tourneeAutorisee(agent2, t2)).id).toBe(t2);
  expect((await tourneeDuJour("agent-1"))?.id).toBe(t1);
  // L'agent 2 ne prend pas un arrêt déjà confié à l'agent 1.
  await expect(modifier(t2, [b, a], "agent")).rejects.toMatchObject({ status: 409 });
  expect(await arrets(t2)).toEqual([b]);
});

test("l'habitant ne change plus le type d'un problème déjà planifié", async () => {
  const db = await base();
  const [sig] = await db.select().from(schema.signalements);
  await changerStatut(sig.incidentId!, "planifie", "mairie");
  expect(await confirmerType(sig.id, sig.navigateurId, "tags")).toMatchObject({ ok: false });
  expect(await statuts()).toEqual(["nouveau", "planifie"]);
});

test("effacer les signalements efface leurs photos, pas celles des signalements gardés", async () => {
  const db = await base();
  await db.delete(schema.photos);
  const photo = { photoBase64: "AAAA", mime: "image/jpeg" };
  await recevoirSignalement(signalement({ ...photo, position: [5.46, 43.52] }));
  await recevoirSignalement(signalement({ ...photo, position: [5.44, 43.535], origine: "terrain" }));
  expect(await db.select().from(schema.photos)).toHaveLength(2);
  await viderDemo(db);
  expect(await db.select().from(schema.photos)).toHaveLength(1);
  await viderDemo(db, true);
  expect(await db.select().from(schema.photos)).toHaveLength(0);
});
