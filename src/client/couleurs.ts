// Couleurs d'état réservées aux incidents (section 12). Toujours accompagnées d'un chiffre ou d'un texte.
export const ETAT = { danger: "#C8171E", attention: "#E8890C", correct: "#1F9D55", nonObserve: "#8E8580", marine: "#4A2A1A", accent: "#8FD0FF", route: "#1F74BD" };

export function couleurScore(score: number) {
  return score >= 60 ? ETAT.danger : score >= 35 ? ETAT.attention : ETAT.correct;
}

export function couleurGravite(g: number) {
  return g >= 4 ? ETAT.danger : g === 3 ? ETAT.attention : ETAT.correct;
}

export function libelleScore(score: number) {
  return score >= 60 ? "Prioritaire" : score >= 35 ? "À planifier" : "Peut attendre";
}
