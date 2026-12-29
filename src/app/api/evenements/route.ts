// Journal complet des événements de la ville active, pour le curseur de temps.
import { inArray } from "drizzle-orm";
import { base, schema } from "@/donnees/db";
import { exiger, ok, route } from "@/serveur/api";
import { tousIncidents } from "@/serveur/incidents";
import { slugVilleActive } from "@/serveur/ville";

export const GET = route(async (request) => {
  exiger(request, "agent");
  const db = await base();
  const ids = (await tousIncidents(await slugVilleActive())).map((i) => i.id);
  if (ids.length === 0) return ok([]);
  const ev = await db
    .select({ i: schema.evenements.incidentId, t: schema.evenements.type, d: schema.evenements.date, s: schema.evenements.statut, g: schema.evenements.gravite, n: schema.evenements.nbSignalements })
    .from(schema.evenements)
    .where(inArray(schema.evenements.incidentId, ids))
    .orderBy(schema.evenements.date);
  return ok(ev);
});
