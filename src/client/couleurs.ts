// Couleurs d'état réservées aux incidents (section 12). Toujours accompagnées d'un chiffre ou d'un texte.
export const ETAT = { danger: "#C8171E", attention: "#DB5F0A", correct: "#1F9D55", nonObserve: "#8C8798", marine: "#5E4DA8", accent: "#E0A526", route: "#5A3FD0" };

export function couleurScore(score: number) {
  return score >= 60 ? ETAT.danger : score >= 35 ? ETAT.attention : ETAT.correct;
}

export function couleurGravite(g: number) {
  return g >= 4 ? ETAT.danger : g === 3 ? ETAT.attention : ETAT.correct;
}

export function libelleScore(score: number) {
  return score >= 60 ? "Prioritaire" : score >= 35 ? "À planifier" : "Peut attendre";
}
