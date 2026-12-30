CREATE INDEX "incidents_troncon" ON "incidents" USING btree ("troncon_id");--> statement-breakpoint
CREATE INDEX "notifications_suivi" ON "notifications" USING btree ("suivi_code");--> statement-breakpoint
CREATE INDEX "passages_incident" ON "passages" USING btree ("incident_id");--> statement-breakpoint
CREATE INDEX "signalements_incident" ON "signalements" USING btree ("incident_id");--> statement-breakpoint
CREATE INDEX "suivis_incident" ON "suivis" USING btree ("incident_id");--> statement-breakpoint
CREATE INDEX "suivis_signalement" ON "suivis" USING btree ("signalement_id");--> statement-breakpoint
CREATE INDEX "tournees_statut" ON "tournees" USING btree ("statut","cree_le");