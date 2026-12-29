// Historique des actions réalisées (agents, mairie, système), les plus récentes d'abord.
import { and, desc, eq, inArray } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { typesActions } from "../domaine/evenements";

export interface Action {
  id: number;
  date: string;
  type: string;
  auteur: string;
  incidentId: string;
  description: string;
  categorie: string;
  gravite: number;
  origine: string;
}

export async function actionsRecentes(slug: string, limite = 120): Promise<Action[]> {
  const db = await base();
  const lignes = await db
    .select({
      id: schema.evenements.id,
      date: schema.evenements.date,
      type: schema.evenements.type,
      auteur: schema.evenements.auteur,
      incidentId: schema.evenements.incidentId,
      gravite: schema.evenements.gravite,
      description: schema.incidents.description,
      categorie: schema.incidents.categorie,
      origine: schema.incidents.origine,
    })
    .from(schema.evenements)
    .innerJoin(schema.incidents, eq(schema.incidents.id, schema.evenements.incidentId))
    .where(and(eq(schema.incidents.ville, slug), inArray(schema.evenements.type, [...typesActions])))
    .orderBy(desc(schema.evenements.date))
    .limit(limite);
  return lignes.map((l) => ({ ...l, date: new Date(l.date).toISOString() }));
}
