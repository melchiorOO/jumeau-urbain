// Fiche complète d'un incident pour les agents et la mairie : rue, équipement, santé de la rue,
// journal, passages, première analyse et histoire du lieu (incidents voisins, résolus compris).
import { and, between, eq, ne, or } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { distanceM, type Position } from "../domaine/geo";
import { ErreurApi } from "./erreurs";
import { santeParTroncon } from "./etat-ville";
import { ville } from "./ville";
import { vueAgent } from "./vues";

/** Rayon de « l'histoire du lieu » : les incidents du même tronçon ou à moins de cette distance. */
const RAYON_HISTOIRE_M = 50;
const MAX_HISTOIRE = 12;
/** Un peu plus que le rayon, en degrés (France métropolitaine) : la base n'envoie que les voisins possibles. */
const MARGE_DEGRES = 0.001;

type ReponseIaStockee = { fournisseur?: string; simulee?: boolean; erreur?: string } | null;

export async function ficheIncident(id: string) {
  const db = await base();
  const inc = (await db.select().from(schema.incidents).where(eq(schema.incidents.id, id)))[0];
  if (!inc) throw new ErreurApi(404, "Incident introuvable.");
  const v = await ville(inc.ville);
  const ici: Position = [inc.lon, inc.lat];

  const [evenements, passages, premiers, autres] = await Promise.all([
    db.select().from(schema.evenements).where(eq(schema.evenements.incidentId, id)).orderBy(schema.evenements.date),
    db.select().from(schema.passages).where(eq(schema.passages.incidentId, id)),
    // Première analyse reçue pour cet incident (réponse d'origine conservée).
    db.select().from(schema.signalements).where(eq(schema.signalements.incidentId, id)).orderBy(schema.signalements.creeLe).limit(1),
    db.select().from(schema.incidents).where(and(
      eq(schema.incidents.ville, inc.ville),
      ne(schema.incidents.id, id),
      or(
        inc.tronconId ? eq(schema.incidents.tronconId, inc.tronconId) : undefined,
        and(between(schema.incidents.lon, inc.lon - MARGE_DEGRES, inc.lon + MARGE_DEGRES), between(schema.incidents.lat, inc.lat - MARGE_DEGRES, inc.lat + MARGE_DEGRES)),
      ),
    )),
  ]);
  const voisins = autres.filter((x) => (inc.tronconId && x.tronconId === inc.tronconId) || distanceM([x.lon, x.lat], ici) < RAYON_HISTOIRE_M);
  const troncon = inc.tronconId ? v.tronconsParId.get(inc.tronconId) : undefined;
  const sante = inc.tronconId ? (await santeParTroncon([inc, ...voisins.filter((x) => x.tronconId === inc.tronconId)]))[inc.tronconId] : null;
  const equipement = inc.equipementId ? [...v.equipements.features, ...v.arrets.features].find((e) => e.properties.id === inc.equipementId) : undefined;
  const premier = premiers[0];
  const rIa = (premier?.reponseIa ?? null) as ReponseIaStockee;

  return {
    incident: vueAgent(inc),
    photo: inc.photoId ? `/api/photos/${inc.photoId}` : null,
    photoReparation: inc.photoReparationId ? `/api/photos/${inc.photoReparationId}` : null,
    rue: troncon?.properties.nom ?? null,
    equipement: equipement ? { nom: equipement.properties.nom, type: equipement.properties.type } : null,
    lieuSensible: inc.lieuSensibleNom ? { nom: inc.lieuSensibleNom, distanceM: inc.lieuSensibleDistanceM } : null,
    sante,
    evenements: evenements.map((e) => {
      const d = e.details as { commentaire?: string; message?: string } | null;
      return { type: e.type, date: e.date, statut: e.statut, gravite: e.gravite, auteur: e.auteur, commentaire: d?.commentaire ?? d?.message ?? null };
    }),
    passages: passages.map((p) => ({ reponse: p.reponse, date: p.date })),
    analyse: rIa
      ? { fournisseur: rIa.fournisseur ?? "simulation", simulee: rIa.simulee ?? true, erreur: rIa.erreur ?? null, categorieIa: premier?.categorieIa ?? null, categorieConfirmee: premier?.categorieConfirmee ?? null }
      : null,
    historiqueLieu: voisins
      .sort((a, b) => b.creeLe.localeCompare(a.creeLe))
      .slice(0, MAX_HISTOIRE)
      .map((x) => ({ id: x.id, categorie: x.categorie, description: x.description, statut: x.statut, creeLe: x.creeLe, resoluLe: x.resoluLe, distanceM: Math.round(distanceM([x.lon, x.lat], ici)) })),
  };
}
