// Statuts d'un incident et transitions autorisées : un seul fichier, testé (section 10).
export const statuts = [
  "nouveau",
  "a_verifier",
  "planifie",
  "pris_en_charge",
  "peut_etre_repare",
  "transmis",
  "resolu",
  "rejete",
] as const;
export type Statut = (typeof statuts)[number];

export const libellesStatut: Record<Statut, string> = {
  nouveau: "Nouveau",
  a_verifier: "À vérifier",
  planifie: "Planifié",
  pris_en_charge: "Pris en charge",
  peut_etre_repare: "Peut-être réparé",
  transmis: "Transmis",
  resolu: "Résolu",
  rejete: "Rejeté",
};

const transitions: Record<Statut, Statut[]> = {
  nouveau: ["a_verifier", "planifie", "pris_en_charge", "peut_etre_repare", "transmis", "resolu", "rejete"],
  a_verifier: ["nouveau", "planifie", "pris_en_charge", "peut_etre_repare", "transmis", "resolu", "rejete"],
  planifie: ["nouveau", "pris_en_charge", "peut_etre_repare", "transmis", "resolu", "rejete"],
  pris_en_charge: ["planifie", "peut_etre_repare", "transmis", "resolu"],
  peut_etre_repare: ["nouveau", "a_verifier", "planifie", "pris_en_charge", "resolu"],
  transmis: ["nouveau", "pris_en_charge", "resolu"],
  // Un incident résolu peut être rouvert s'il revient : on ne supprime jamais rien.
  resolu: ["nouveau"],
  rejete: ["a_verifier"],
};

export function transitionAutorisee(de: Statut, vers: Statut): boolean {
  return de === vers || transitions[de].includes(vers);
}

export function estOuvert(s: string): boolean {
  return s !== "resolu" && s !== "rejete";
}

/** Statuts visibles par l'habitant sur sa page de suivi (sans gravité ni score). */
export function etapeSuivi(s: Statut): { etape: number; libelle: string } {
  switch (s) {
    case "resolu":
      return { etape: 4, libelle: "Réparé" };
    case "pris_en_charge":
    case "peut_etre_repare":
      return { etape: 3, libelle: "Pris en charge" };
    case "planifie":
      return { etape: 2, libelle: "Intervention prévue" };
    case "transmis":
      return { etape: 2, libelle: "Transmis à l'organisme compétent" };
    case "rejete":
      return { etape: 1, libelle: "Enregistré" };
    default:
      return { etape: 1, libelle: "Enregistré" };
  }
}
