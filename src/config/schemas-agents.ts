// Formes acceptées pour les horaires et les activités des agents (validation des routes).
import { z } from "zod";

const heure = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "heure attendue : HH:MM");
export const schemaDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date attendue : AAAA-MM-JJ").refine((d) => !Number.isNaN(new Date(`${d}T12:00:00`).getTime()), "date impossible");
const jours = z.array(z.number().int().min(1).max(7)).min(1).max(7);
const ordre = (x: { debut: string; fin: string }) => x.debut < x.fin;
const messageOrdre = "la fin doit être après le début";

export const schemaAgent = z.object({
  nom: z.string().trim().min(1).max(40).optional(),
  horaires: z.object({ jours, debut: heure, fin: heure }).refine(ordre, messageOrdre).optional(),
});

/** Récurrente (des jours) OU ponctuelle (une date), jamais les deux. */
export const schemaActivite = z
  .object({ titre: z.string().trim().min(1).max(80), jours: jours.nullable(), date: schemaDate.nullable(), debut: heure, fin: heure })
  .refine(ordre, messageOrdre)
  .refine((a) => (a.jours === null) !== (a.date === null), "choisissez des jours ou une date");

export const schemaReglagesTournees = z.object({
  mode: z.enum(["equilibre", "metier"]).optional(),
  heureDebut: heure.optional(),
  dureeMin: z.number().int().min(60).max(720).optional(),
  arretsMax: z.number().int().min(1).max(20).optional(),
});
