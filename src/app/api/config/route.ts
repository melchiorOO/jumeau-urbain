// Réglages publics utiles au navigateur (aucune clé ici).
import { ok, route } from "@/serveur/api";

export const GET = route(async () =>
  ok({
    fondCarte: process.env.FOND_CARTE_URL || "https://tiles.openfreemap.org/styles/positron",
    iaFournisseur: (process.env.IA_FOURNISSEUR || "simulation").trim().toLowerCase(),
  }),
);
