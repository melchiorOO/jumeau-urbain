// Santé des tronçons et version des données (pour l'interrogation régulière du serveur).
import { sql, eq } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { santeTroncon, type SanteTroncon } from "../domaine/jumeau";
import type { Incident } from "./incidents";

export async function versionDonnees(slug: string): Promise<string> {
  const db = await base();
  const r = await db
    .select({ n: sql<number>`count(*)::int`, m: sql<string>`coalesce(max(${schema.incidents.majLe})::text, '')` })
    .from(schema.incidents)
    .where(eq(schema.incidents.ville, slug));
  const p = await db.select({ n: sql<number>`count(*)::int` }).from(schema.passages);
  return `${r[0].n}-${r[0].m}-${p[0].n}`;
}

/** Santé de chaque tronçon observé. Les autres sont « non observés ». */
export async function santeParTroncon(incidents: Incident[], maintenant = new Date()): Promise<Record<string, SanteTroncon>> {
  const db = await base();
  const passages = await db
    .select({ incidentId: schema.passages.incidentId, n: sql<number>`count(*)::int` })
    .from(schema.passages)
    .groupBy(schema.passages.incidentId);
  const parIncident = new Map(passages.map((p) => [p.incidentId, p.n]));
  const groupes = new Map<string, { incidents: Incident[]; passages: number }>();
  for (const i of incidents) {
    if (!i.tronconId || i.statut === "rejete") continue;
    const g = groupes.get(i.tronconId) ?? { incidents: [], passages: 0 };
    g.incidents.push(i);
    g.passages += parIncident.get(i.id) ?? 0;
    groupes.set(i.tronconId, g);
  }
  const res: Record<string, SanteTroncon> = {};
  for (const [id, g] of groupes) res[id] = santeTroncon(g.incidents.map((i) => ({ statut: i.statut, gravite: i.gravite, categorie: i.categorie, resoluLe: i.resoluLe })), g.passages, maintenant);
  return res;
}
