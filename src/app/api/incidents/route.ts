// Agents et mairie : liste des incidents de la ville active, avec score recalculé et fraîcheur.
import { sql } from "drizzle-orm";
import { base, schema } from "@/donnees/db";
import { exiger, ok, route } from "@/serveur/api";
import { tousIncidents } from "@/serveur/incidents";
import { slugVilleActive } from "@/serveur/ville";
import { santeParTroncon, versionDonnees } from "@/serveur/etat-ville";
import { vueAgent } from "@/serveur/vues";

export const GET = route(async (request) => {
  exiger(request, "agent");
  const url = new URL(request.url);
  const slug = await slugVilleActive();
  const version = await versionDonnees(slug);
  if (url.searchParams.get("version") === version) return ok({ inchange: true, version });
  const liste = await tousIncidents(slug);
  const maintenant = new Date();
  const sante = await santeParTroncon(liste, maintenant);
  const db = await base();
  const passages = new Map(
    (await db.select({ id: schema.passages.incidentId, n: sql<number>`count(*)::int` }).from(schema.passages).groupBy(schema.passages.incidentId)).map((p) => [p.id, p.n]),
  );
  return ok({
    inchange: false,
    version,
    ville: slug,
    maintenant: maintenant.toISOString(),
    incidents: liste.map((i) => vueAgent(i, maintenant, passages.get(i.id) ?? 0)),
    sante,
  });
});
