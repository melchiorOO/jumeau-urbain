// Libellés des événements de la vie d'un incident (fiche incident, historique des actions).
export const libellesEvenement: Record<string, string> = {
  signale: "Signalé",
  confirme: "Confirmé",
  aggrave: "Aggravé",
  corrige: "Corrigé",
  pris_en_charge: "Pris en charge",
  repare: "Réparé",
  peut_etre_repare: "Peut-être réparé",
  transmis: "Transmis",
  planifie: "Planifié",
  rejete: "Rejeté",
  nouveau: "Rouvert",
  alerte_astreinte: "Alerte astreinte (simulée)",
  passage_oui: "Passage : toujours là",
  passage_non: "Passage : plus là",
  passage_pas_vu: "Passage : pas vu",
  type_corrige: "Type corrigé par l'habitant",
};

/** Les actions faites par des personnes (agents, mairie), par opposition aux signalements reçus. */
export const typesActions = ["pris_en_charge", "repare", "peut_etre_repare", "transmis", "planifie", "rejete", "corrige", "nouveau", "passage_oui", "passage_non", "passage_pas_vu", "alerte_astreinte"] as const;
