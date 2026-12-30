// Liste des incidents de la ville active pour les cartes des agents et de la mairie.
// Le navigateur envoie la version qu'il a déjà : si rien n'a changé, on ne renvoie rien.
import { sql } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { tousIncidents } from "./incidents";
import { santeParTroncon, versionDonnees } from "./etat-ville";
import { slugVilleActive } from "./ville";
import { vueAgent } from "./vues";

export async function listeIncidents(versionConnue: string | null) {
  const slug = await slugVilleActive();
  const version = await versionDonnees(slug);
  if (versionConnue === version) return { inchange: true as const, version };
  const liste = await tousIncidents(slug);
  const maintenant = new Date();
  const sante = await santeParTroncon(liste, maintenant);
  const db = await base();
  const passages = new Map(
    (await db.select({ id: schema.passages.incidentId, n: sql<number>`count(*)::int` }).from(schema.passages).groupBy(schema.passages.incidentId)).map((p) => [p.id, p.n]),
  );
  return {
    inchange: false as const,
    version,
    ville: slug,
    maintenant: maintenant.toISOString(),
    incidents: liste.map((i) => vueAgent(i, maintenant, passages.get(i.id) ?? 0)),
    sante,
  };
}
