// « Toujours là ? » : un agent qui passe près d'un incident ouvert confirme ou infirme, sans saisie.
import { reglagesPassage } from "../config/reglages";

const HEURE = 3_600_000;

export type ReponsePassage = "oui" | "non" | "pas_vu";

/** On ne pose la question qu'à pied ou à l'arrêt (pas en conduisant), près de l'incident, et pas deux fois en 24 h. */
export function peutDemander(p: { distanceM: number; vitesseKmh: number | null; derniereQuestion: string | null; maintenant: Date; conduite?: boolean }, r = reglagesPassage) {
  const enConduite = !!p.conduite && r.conduite.autorisee;
  const rayon = enConduite ? r.conduite.rayonQuestionM : r.rayonQuestionM;
  const vitesseMax = enConduite ? r.conduite.vitesseMaxKmh : r.vitesseMaxKmh;
  if (p.distanceM > rayon) return { ok: false as const, raison: "trop loin" };
  if (p.vitesseKmh !== null && p.vitesseKmh > vitesseMax) return { ok: false as const, raison: "en mouvement rapide (pas de question au volant)" };
  if (p.derniereQuestion && p.maintenant.getTime() - new Date(p.derniereQuestion).getTime() < r.delaiEntreQuestionsH * HEURE) return { ok: false as const, raison: "déjà demandé il y a moins de 24 h" };
  return { ok: true as const };
}

/**
 * Effet d'une réponse, compte tenu des réponses précédentes (les plus anciennes d'abord).
 * - « oui » : l'incident est confirmé (sa fraîcheur repart à zéro) ;
 * - premier « non » : « peut-être réparé » ;
 * - deuxième « non » sans « oui » entre les deux : résolu ;
 * - « pas vu » : rien ne change, le passage est seulement noté.
 */
export function effetPassage(precedentes: ReponsePassage[], reponse: ReponsePassage): "confirme" | "peut_etre_repare" | "resolu" | "aucun" {
  if (reponse === "oui") return "confirme";
  if (reponse === "pas_vu") return "aucun";
  const depuisDernierOui = precedentes.slice(precedentes.lastIndexOf("oui") + 1);
  return depuisDernierOui.includes("non") ? "resolu" : "peut_etre_repare";
}

/** Vitesse entre deux positions GPS, quand le téléphone ne la donne pas. */
export function vitesseKmh(distanceM: number, dureeMs: number) {
  if (dureeMs <= 0) return null;
  return (distanceM / 1000) / (dureeMs / HEURE);
}
