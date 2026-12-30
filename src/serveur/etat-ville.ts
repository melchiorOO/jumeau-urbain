// Santé des tronçons et version des données (pour l'interrogation régulière du serveur).
import { sql, eq } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { santeTroncon, type SanteTroncon } from "../domaine/jumeau";
import type { Incident } from "./incidents";

export async function versionDonnees(slug: string): Promise<string> {
  const db = await base();
  // La somme des dates bouge à chaque modification, même enregistrée dans le désordre ; un maximum en raterait.
  const [r] = await db
    .select({
      n: sql<number>`count(*)::int`,
      m: sql<string>`coalesce(sum(extract(epoch from ${schema.incidents.majLe})), 0)::text`,
      p: sql<number>`(select count(*)::int from ${schema.passages})`,
    })
    .from(schema.incidents)
    .where(eq(schema.incidents.ville, slug));
  return `${r.n}-${r.m}-${r.p}`;
}

/** Nombre de passages d'agents par incident. */
export async function passagesParIncident(): Promise<Map<string, number>> {
  const db = await base();
  const l = await db.select({ id: schema.passages.incidentId, n: sql<number>`count(*)::int` }).from(schema.passages).groupBy(schema.passages.incidentId);
  return new Map(l.map((p) => [p.id, p.n]));
}

/** Santé de chaque tronçon observé. Les autres sont « non observés ». */
export async function santeParTroncon(incidents: Incident[], maintenant = new Date(), passages?: Map<string, number>): Promise<Record<string, SanteTroncon>> {
  const parIncident = passages ?? (await passagesParIncident());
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
