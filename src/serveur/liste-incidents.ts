// Liste des incidents de la ville active pour les cartes des agents et de la mairie.
// Le navigateur envoie la version qu'il a déjà : si rien n'a changé, on ne renvoie rien.
import { tousIncidents } from "./incidents";
import { passagesParIncident, santeParTroncon, versionDonnees } from "./etat-ville";
import { slugVilleActive } from "./ville";
import { vueAgent } from "./vues";

export async function listeIncidents(versionConnue: string | null) {
  const slug = await slugVilleActive();
  const version = await versionDonnees(slug);
  if (versionConnue === version) return { inchange: true as const, version };
  const [liste, passages] = await Promise.all([tousIncidents(slug), passagesParIncident()]);
  const maintenant = new Date();
  const sante = await santeParTroncon(liste, maintenant, passages);
  return {
    inchange: false as const,
    version,
    ville: slug,
    maintenant: maintenant.toISOString(),
    incidents: liste.map((i) => vueAgent(i, maintenant, passages.get(i.id) ?? 0)),
    sante,
  };
}
