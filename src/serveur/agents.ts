// Agents de la ville et leurs emplois du temps. Six agents de démonstration sont créés la première fois.
import { and, eq } from "drizzle-orm";
import { base, schema, type Base } from "../donnees/db";
import { agentsDemo } from "../donnees/agents-demo";
import type { Activite, AgentAvecActivites, Horaires } from "../domaine/emploi-du-temps";
import { ErreurApi } from "./erreurs";
import { nouvelId } from "./incidents";
import { slugVilleActive } from "./ville";

async function assurerDemo(db: Base, ville: string) {
  if ((await db.select({ id: schema.agents.id }).from(schema.agents).limit(1)).length) return;
  const { agents, activites } = agentsDemo(ville);
  // Identifiants fixes : deux premières lectures en même temps ne créent pas de doublon.
  await db.insert(schema.agents).values(agents).onConflictDoNothing();
  await db.insert(schema.activites).values(activites).onConflictDoNothing();
}

export async function listeAgents(): Promise<AgentAvecActivites[]> {
  const db = await base();
  const ville = await slugVilleActive();
  await assurerDemo(db, ville);
  const [agents, activites] = await Promise.all([
    db.select().from(schema.agents).where(eq(schema.agents.ville, ville)).orderBy(schema.agents.id),
    db.select().from(schema.activites),
  ]);
  return agents.map((a) => ({
    id: a.id, nom: a.nom, metier: a.metier, services: a.services as string[], horaires: a.horaires as Horaires, origine: a.origine,
    activites: activites.filter((x) => x.agentId === a.id).map((x) => ({ id: x.id, agentId: x.agentId, titre: x.titre, jours: x.jours as number[] | null, date: x.date, debut: x.debut, fin: x.fin })),
  }));
}

async function agentExistant(db: Base, id: string) {
  const a = (await db.select().from(schema.agents).where(eq(schema.agents.id, id)))[0];
  if (!a) throw new ErreurApi(404, "Agent introuvable.");
  return a;
}

/** Renvoie vrai seulement si un champ connu a réellement changé (sinon la réponse ne doit pas prétendre le contraire). */
export async function modifierAgent(id: string, champs: { nom?: string; horaires?: Horaires }): Promise<boolean> {
  const db = await base();
  await agentExistant(db, id);
  const donnes = Object.fromEntries(Object.entries(champs).filter(([, v]) => v !== undefined));
  if (!Object.keys(donnes).length) return false;
  await db.update(schema.agents).set(donnes).where(eq(schema.agents.id, id));
  return true;
}

export async function ajouterActivite(agentId: string, a: Omit<Activite, "id" | "agentId">) {
  const db = await base();
  await agentExistant(db, agentId);
  const id = nouvelId();
  await db.insert(schema.activites).values({ id, agentId, ...a, origine: "mairie" });
  return { id };
}

/** Renvoie vrai seulement si une activité a réellement été supprimée (id et agent concordants). */
export async function retirerActivite(agentId: string, id: string): Promise<boolean> {
  const db = await base();
  const retirees = await db
    .delete(schema.activites)
    .where(and(eq(schema.activites.id, id), eq(schema.activites.agentId, agentId)))
    .returning({ id: schema.activites.id });
  return retirees.length > 0;
}
