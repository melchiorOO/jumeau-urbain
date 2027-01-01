// Schéma de la base (section 10). Mêmes tables avec PGlite (local) et Postgres (hébergé).
import { pgTable, text, integer, real, boolean, timestamp, jsonb, serial, index } from "drizzle-orm/pg-core";

const date = (nom: string) => timestamp(nom, { withTimezone: true, mode: "string" });

export const villes = pgTable("villes", {
  slug: text("slug").primaryKey(),
  nom: text("nom").notNull(),
  actif: boolean("actif").notNull().default(false),
  importeLe: date("importe_le").notNull().defaultNow(),
  dossier: text("dossier").notNull(),
  organismes: jsonb("organismes"), // version modifiée dans l'écran « Organismes » (sinon celle du fichier)
});

export const photos = pgTable("photos", {
  id: text("id").primaryKey(),
  mime: text("mime").notNull(),
  donnees: text("donnees").notNull(), // base64, 400 Ko au plus, sans EXIF
  taille: integer("taille").notNull(),
  restreinte: boolean("restreinte").notNull().default(false), // hors sujet ou choquante : accès mairie seulement
  creeLe: date("cree_le").notNull().defaultNow(),
});

export const incidents = pgTable(
  "incidents",
  {
    id: text("id").primaryKey(),
    ville: text("ville").notNull(),
    categorie: text("categorie").notNull(),
    titre: text("titre"),
    description: text("description").notNull(),
    gravite: integer("gravite").notNull(),
    raisonGravite: text("raison_gravite"),
    confiance: real("confiance").notNull(),
    nbSignalements: integer("nb_signalements").notNull().default(1),
    score: integer("score").notNull().default(0),
    explication: text("explication").notNull().default(""),
    organismeId: text("organisme_id"),
    organismeNom: text("organisme_nom"),
    organismeAConfirmer: boolean("organisme_a_confirmer").notNull().default(true),
    horsMairie: boolean("hors_mairie").notNull().default(false),
    tronconId: text("troncon_id"),
    equipementId: text("equipement_id"),
    lieuSensibleNom: text("lieu_sensible_nom"),
    lieuSensibleDistanceM: real("lieu_sensible_distance_m"),
    statut: text("statut").notNull(),
    lon: real("lon").notNull(),
    lat: real("lat").notNull(),
    origine: text("origine").notNull(), // terrain, import (demandes de la mairie), synthetique, capteur
    analyseSimulee: boolean("analyse_simulee").notNull().default(true),
    photoId: text("photo_id"),
    photoReparationId: text("photo_reparation_id"),
    derniereConfirmation: date("derniere_confirmation").notNull().defaultNow(),
    creeLe: date("cree_le").notNull().defaultNow(),
    majLe: date("maj_le").notNull().defaultNow(),
    resoluLe: date("resolu_le"),
    energie: jsonb("energie"), // { type, heures_par_jour } pour les cas d'éclairage inutile
  },
  (t) => [index("incidents_ville_statut").on(t.ville, t.statut), index("incidents_troncon").on(t.tronconId)],
);

export const signalements = pgTable("signalements", {
  id: text("id").primaryKey(),
  incidentId: text("incident_id"),
  ville: text("ville").notNull(),
  creeLe: date("cree_le").notNull().defaultNow(),
  photoId: text("photo_id"),
  texte: text("texte"),
  lon: real("lon").notNull(),
  lat: real("lat").notNull(),
  sourcePosition: text("source_position").notNull(), // navigateur, exif, manuelle, import
  navigateurId: text("navigateur_id").notNull(),
  categorieIa: text("categorie_ia"),
  categorieConfirmee: text("categorie_confirmee"),
  reponseIa: jsonb("reponse_ia"), // réponse d'origine, conservée pour mesurer la fiabilité
  origine: text("origine").notNull(),
  traitement: text("traitement").notNull(), // enregistre, a_verifier, police, rejete
  suiviCode: text("suivi_code"),
}, (t) => [index("signalements_incident").on(t.incidentId)]);

export const evenements = pgTable(
  "evenements",
  {
    id: serial("id").primaryKey(),
    incidentId: text("incident_id").notNull(),
    type: text("type").notNull(),
    date: date("date").notNull().defaultNow(),
    statut: text("statut").notNull(),
    gravite: integer("gravite").notNull(),
    nbSignalements: integer("nb_signalements"),
    auteur: text("auteur").notNull(), // habitant, agent, mairie, ia, capteur, systeme
    details: jsonb("details"),
  },
  (t) => [index("evenements_incident").on(t.incidentId)],
);

export const passages = pgTable("passages", {
  id: serial("id").primaryKey(),
  incidentId: text("incident_id").notNull(),
  reponse: text("reponse").notNull(), // oui, non, pas_vu
  date: date("date").notNull().defaultNow(),
  sessionAgent: text("session_agent").notNull(),
}, (t) => [index("passages_incident").on(t.incidentId)]);

export const sessionsCapteur = pgTable("sessions_capteur", {
  id: text("id").primaryKey(),
  creeLe: date("cree_le").notNull().defaultNow(),
  origine: text("origine").notNull(), // reel, simulation
  nbChocs: integer("nb_chocs").notNull().default(0),
});

export const chocs = pgTable("chocs", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  lon: real("lon").notNull(),
  lat: real("lat").notNull(),
  intensite: real("intensite").notNull(),
  vitesseKmh: real("vitesse_kmh").notNull(),
  date: date("date").notNull(),
  fenetre: jsonb("fenetre"),
  ignore: text("ignore"), // raison si le choc a été écarté (ralentisseur…)
});

export const tournees = pgTable("tournees", {
  id: text("id").primaryKey(),
  ville: text("ville").notNull(),
  creeLe: date("cree_le").notNull().defaultNow(),
  equipe: text("equipe").notNull(),
  statut: text("statut").notNull(), // proposee, validee
  entree: jsonb("entree").notNull(),
  proposition: jsonb("proposition").notNull(), // ce que l'IA a proposé
  actuelle: jsonb("actuelle").notNull(), // après modifications humaines
  avancement: integer("avancement").notNull().default(0),
  agentId: text("agent_id"), // tournée distribuée à un agent (null : proposée par une équipe pour elle-même)
  jour: text("jour"), // « AAAA-MM-JJ » ; null : le jour de sa création
}, (t) => [index("tournees_statut").on(t.statut, t.creeLe)]);

// Agents et emplois du temps, saisis par la mairie.
export const agents = pgTable("agents", {
  id: text("id").primaryKey(),
  ville: text("ville").notNull(),
  nom: text("nom").notNull(),
  metier: text("metier").notNull(),
  services: jsonb("services").notNull(), // codes de catégories
  horaires: jsonb("horaires").notNull(), // { jours: [1..7], debut, fin }
  origine: text("origine").notNull(), // synthetique (démo) ou mairie
});

export const activites = pgTable(
  "activites",
  {
    id: text("id").primaryKey(),
    agentId: text("agent_id").notNull(),
    titre: text("titre").notNull(),
    jours: jsonb("jours"), // récurrente : jours de la semaine (1 = lundi) ; null si ponctuelle
    date: text("date"), // ponctuelle : « AAAA-MM-JJ »
    debut: text("debut").notNull(),
    fin: text("fin").notNull(),
    origine: text("origine").notNull(),
  },
  (t) => [index("activites_agent").on(t.agentId)],
);

export const decisions = pgTable("decisions", {
  id: serial("id").primaryKey(),
  date: date("date").notNull().defaultNow(),
  objetType: text("objet_type").notNull(), // tournee, alerte, refection, energie
  objetId: text("objet_id").notNull(),
  proposition: jsonb("proposition"),
  choix: text("choix").notNull(), // accepte, modifie, refuse
  raison: text("raison"),
  auteur: text("auteur").notNull(),
});

export const suivis = pgTable("suivis", {
  code: text("code").primaryKey(),
  signalementId: text("signalement_id").notNull(),
  incidentId: text("incident_id"),
  contact: text("contact"), // jamais exporté
  creeLe: date("cree_le").notNull().defaultNow(),
}, (t) => [index("suivis_incident").on(t.incidentId), index("suivis_signalement").on(t.signalementId)]);

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  suiviCode: text("suivi_code").notNull(),
  date: date("date").notNull().defaultNow(),
  texte: text("texte").notNull(),
}, (t) => [index("notifications_suivi").on(t.suiviCode)]);

export const reglages = pgTable("reglages", {
  cle: text("cle").primaryKey(),
  valeur: jsonb("valeur").notNull(),
});
