// Ce que la mairie peut envoyer quand elle importe ses demandes.
import { z } from "zod";
import { LIGNES_MAX, TEXTE_MAX } from "../domaine/import-demandes";

const date = z.iso.datetime().nullable();
export const schemaDemandes = z.object({
  exemple: z.boolean().default(false),
  demandes: z.array(z.object({
    texte: z.string().trim().min(1).max(TEXTE_MAX),
    adresse: z.string().max(200),
    date,
    clotureLe: date,
    position: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).nullable(),
  })).min(1).max(LIGNES_MAX),
});
