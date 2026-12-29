// Fiche incident (agents, mairie) et actions : prendre en charge, réparé, corriger, transmettre.
import { z } from "zod";
import { eq, and, ne } from "drizzle-orm";
import { base, schema } from "@/donnees/db";
import { corpsValide, erreur, exiger, ok, route } from "@/serveur/api";
import { changerStatut, corrigerIncident, journaliser } from "@/serveur/incidents";
import { vueAgent } from "@/serveur/vues";
import { ville } from "@/serveur/ville";
import { santeParTroncon } from "@/serveur/etat-ville";
import { distanceM, type Position } from "@/domaine/geo";
import { codesCategories } from "@/domaine/categories";

export const GET = route(async (request, { params }) => {
  exiger(request, "agent");
  const { id } = await params;
  const db = await base();
  const inc = (await db.select().from(schema.incidents).where(eq(schema.incidents.id, id)))[0];
  if (!inc) return erreur(404, "Incident introuvable.");
  const v = await ville(inc.ville);
  const evenements = await db.select().from(schema.evenements).where(eq(schema.evenements.incidentId, id)).orderBy(schema.evenements.date);
  // Histoire du lieu : incidents du même tronçon ou à moins de 50 m, y compris résolus.
  const voisins = (await db.select().from(schema.incidents).where(and(eq(schema.incidents.ville, inc.ville), ne(schema.incidents.id, id)))).filter(
    (x) => (inc.tronconId && x.tronconId === inc.tronconId) || distanceM([x.lon, x.lat], [inc.lon, inc.lat]) < 50,
  );
  const troncon = inc.tronconId ? v.tronconsParId.get(inc.tronconId) : undefined;
  const sante = inc.tronconId ? (await santeParTroncon([inc, ...voisins.filter((x) => x.tronconId === inc.tronconId)]))[inc.tronconId] : null;
  const equipement = inc.equipementId ? [...v.equipements.features, ...v.arrets.features].find((e) => e.properties.id === inc.equipementId) : undefined;
  const passages = await db.select().from(schema.passages).where(eq(schema.passages.incidentId, id));
  // Première analyse reçue pour cet incident (réponse d'origine conservée).
  const premier = (await db.select().from(schema.signalements).where(eq(schema.signalements.incidentId, id)).orderBy(schema.signalements.creeLe).limit(1))[0];
  const rIa = (premier?.reponseIa ?? null) as { fournisseur?: string; simulee?: boolean; erreur?: string; categorie?: string | null; confiance?: number } | null;
  return ok({
    incident: vueAgent(inc),
    photo: inc.photoId ? `/api/photos/${inc.photoId}` : null,
    photoReparation: inc.photoReparationId ? `/api/photos/${inc.photoReparationId}` : null,
    rue: troncon?.properties.nom ?? null,
    equipement: equipement ? { nom: equipement.properties.nom, type: equipement.properties.type } : null,
    lieuSensible: inc.lieuSensibleNom ? { nom: inc.lieuSensibleNom, distanceM: inc.lieuSensibleDistanceM } : null,
    sante,
    evenements: evenements.map((e) => ({ type: e.type, date: e.date, statut: e.statut, gravite: e.gravite, auteur: e.auteur })),
    passages: passages.map((p) => ({ reponse: p.reponse, date: p.date })),
    analyse: rIa ? { fournisseur: rIa.fournisseur ?? "simulation", simulee: rIa.simulee ?? true, erreur: rIa.erreur ?? null, categorieIa: premier?.categorieIa ?? null, categorieConfirmee: premier?.categorieConfirmee ?? null } : null,
    historiqueLieu: voisins
      .sort((a, b) => b.creeLe.localeCompare(a.creeLe))
      .slice(0, 12)
      .map((x) => ({ id: x.id, categorie: x.categorie, description: x.description, statut: x.statut, creeLe: x.creeLe, resoluLe: x.resoluLe, distanceM: Math.round(distanceM([x.lon, x.lat] as Position, [inc.lon, inc.lat])) })),
  });
});

const schemaAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("prendre") }),
  z.object({ action: z.literal("repare"), photoId: z.string().uuid().nullable().default(null) }),
  z.object({ action: z.literal("corriger"), categorie: z.enum(codesCategories).optional(), gravite: z.number().int().min(1).max(5).optional() }),
  z.object({ action: z.literal("transmettre") }),
  z.object({ action: z.literal("rejeter"), raison: z.string().max(200) }),
  z.object({ action: z.literal("rouvrir") }),
  z.object({ action: z.literal("confirmer_capteur") }),
]);

export const PATCH = route(async (request, { params }) => {
  const s = exiger(request, "agent");
  const auteur = s.role === "mairie" ? "mairie" : "agent";
  const { id } = await params;
  const a = await corpsValide(request, schemaAction);
  let inc;
  switch (a.action) {
    case "prendre":
      inc = await changerStatut(id, "pris_en_charge", auteur);
      break;
    case "repare":
      // Photo demandée ; sans photo, l'incident passe en « peut-être réparé » (à confirmer par un autre passage).
      inc = await changerStatut(id, a.photoId ? "resolu" : "peut_etre_repare", auteur, { photoReparationId: a.photoId ?? undefined });
      break;
    case "corriger":
      inc = await corrigerIncident(id, { categorie: a.categorie, gravite: a.gravite }, auteur);
      break;
    case "transmettre":
      inc = await changerStatut(id, "transmis", auteur, { note: "Transmission simulée : aucun message réel n'est envoyé." });
      break;
    case "rejeter":
      inc = await changerStatut(id, "rejete", auteur, { raison: a.raison });
      break;
    case "rouvrir":
      inc = await changerStatut(id, "nouveau", auteur);
      break;
    case "confirmer_capteur": {
      const db = await base();
      const avant = (await db.select().from(schema.incidents).where(eq(schema.incidents.id, id)))[0];
      if (!avant) return erreur(404, "Incident introuvable.");
      await db.update(schema.incidents).set({ statut: "nouveau", confiance: 0.8, derniereConfirmation: new Date().toISOString(), majLe: new Date().toISOString() }).where(eq(schema.incidents.id, id));
      inc = { ...avant, statut: "nouveau" };
      await journaliser(db, inc, "confirme", auteur, { source: "capteur confirmé par un agent" });
      break;
    }
  }
  return ok(vueAgent(inc));
});
