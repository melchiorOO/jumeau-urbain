CREATE TABLE "chocs" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"lon" real NOT NULL,
	"lat" real NOT NULL,
	"intensite" real NOT NULL,
	"vitesse_kmh" real NOT NULL,
	"date" timestamp with time zone NOT NULL,
	"fenetre" jsonb,
	"ignore" text
);
--> statement-breakpoint
CREATE TABLE "decisions" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" timestamp with time zone DEFAULT now() NOT NULL,
	"objet_type" text NOT NULL,
	"objet_id" text NOT NULL,
	"proposition" jsonb,
	"choix" text NOT NULL,
	"raison" text,
	"auteur" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evenements" (
	"id" serial PRIMARY KEY NOT NULL,
	"incident_id" text NOT NULL,
	"type" text NOT NULL,
	"date" timestamp with time zone DEFAULT now() NOT NULL,
	"statut" text NOT NULL,
	"gravite" integer NOT NULL,
	"nb_signalements" integer,
	"auteur" text NOT NULL,
	"details" jsonb
);
--> statement-breakpoint
CREATE TABLE "incidents" (
	"id" text PRIMARY KEY NOT NULL,
	"ville" text NOT NULL,
	"categorie" text NOT NULL,
	"titre" text,
	"description" text NOT NULL,
	"gravite" integer NOT NULL,
	"raison_gravite" text,
	"confiance" real NOT NULL,
	"nb_signalements" integer DEFAULT 1 NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"explication" text DEFAULT '' NOT NULL,
	"organisme_id" text,
	"organisme_nom" text,
	"organisme_a_confirmer" boolean DEFAULT true NOT NULL,
	"hors_mairie" boolean DEFAULT false NOT NULL,
	"troncon_id" text,
	"equipement_id" text,
	"lieu_sensible_nom" text,
	"lieu_sensible_distance_m" real,
	"statut" text NOT NULL,
	"lon" real NOT NULL,
	"lat" real NOT NULL,
	"origine" text NOT NULL,
	"analyse_simulee" boolean DEFAULT true NOT NULL,
	"photo_id" text,
	"photo_reparation_id" text,
	"derniere_confirmation" timestamp with time zone DEFAULT now() NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"maj_le" timestamp with time zone DEFAULT now() NOT NULL,
	"resolu_le" timestamp with time zone,
	"energie" jsonb
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"suivi_code" text NOT NULL,
	"date" timestamp with time zone DEFAULT now() NOT NULL,
	"texte" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "passages" (
	"id" serial PRIMARY KEY NOT NULL,
	"incident_id" text NOT NULL,
	"reponse" text NOT NULL,
	"date" timestamp with time zone DEFAULT now() NOT NULL,
	"session_agent" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "photos" (
	"id" text PRIMARY KEY NOT NULL,
	"mime" text NOT NULL,
	"donnees" text NOT NULL,
	"taille" integer NOT NULL,
	"restreinte" boolean DEFAULT false NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reglages" (
	"cle" text PRIMARY KEY NOT NULL,
	"valeur" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions_capteur" (
	"id" text PRIMARY KEY NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"origine" text NOT NULL,
	"nb_chocs" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "signalements" (
	"id" text PRIMARY KEY NOT NULL,
	"incident_id" text,
	"ville" text NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"photo_id" text,
	"texte" text,
	"lon" real NOT NULL,
	"lat" real NOT NULL,
	"source_position" text NOT NULL,
	"navigateur_id" text NOT NULL,
	"categorie_ia" text,
	"categorie_confirmee" text,
	"reponse_ia" jsonb,
	"origine" text NOT NULL,
	"traitement" text NOT NULL,
	"suivi_code" text
);
--> statement-breakpoint
CREATE TABLE "suivis" (
	"code" text PRIMARY KEY NOT NULL,
	"signalement_id" text NOT NULL,
	"incident_id" text,
	"contact" text,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tournees" (
	"id" text PRIMARY KEY NOT NULL,
	"ville" text NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"equipe" text NOT NULL,
	"statut" text NOT NULL,
	"entree" jsonb NOT NULL,
	"proposition" jsonb NOT NULL,
	"actuelle" jsonb NOT NULL,
	"avancement" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "villes" (
	"slug" text PRIMARY KEY NOT NULL,
	"nom" text NOT NULL,
	"actif" boolean DEFAULT false NOT NULL,
	"importe_le" timestamp with time zone DEFAULT now() NOT NULL,
	"dossier" text NOT NULL,
	"organismes" jsonb
);
--> statement-breakpoint
CREATE INDEX "evenements_incident" ON "evenements" USING btree ("incident_id");--> statement-breakpoint
CREATE INDEX "incidents_ville_statut" ON "incidents" USING btree ("ville","statut");