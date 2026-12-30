CREATE TABLE "activites" (
	"id" text PRIMARY KEY NOT NULL,
	"agent_id" text NOT NULL,
	"titre" text NOT NULL,
	"jours" jsonb,
	"date" text,
	"debut" text NOT NULL,
	"fin" text NOT NULL,
	"origine" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agents" (
	"id" text PRIMARY KEY NOT NULL,
	"ville" text NOT NULL,
	"nom" text NOT NULL,
	"metier" text NOT NULL,
	"services" jsonb NOT NULL,
	"horaires" jsonb NOT NULL,
	"origine" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tournees" ADD COLUMN "agent_id" text;--> statement-breakpoint
ALTER TABLE "tournees" ADD COLUMN "jour" text;--> statement-breakpoint
CREATE INDEX "activites_agent" ON "activites" USING btree ("agent_id");