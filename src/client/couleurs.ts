// Couleurs d'état réservées aux incidents (section 12). Toujours accompagnées d'un chiffre ou d'un texte.
export const ETAT = { danger: "#C8322F", attention: "#D9730D", correct: "#2E7D4F", nonObserve: "#8A8F98", marine: "#25457D" };

export function couleurScore(score: number) {
  return score >= 60 ? ETAT.danger : score >= 35 ? ETAT.attention : ETAT.correct;
}

export function couleurGravite(g: number) {
  return g >= 4 ? ETAT.danger : g === 3 ? ETAT.attention : ETAT.correct;
}

export function libelleScore(score: number) {
  return score >= 60 ? "Prioritaire" : score >= 35 ? "À planifier" : "Peut attendre";
}
