// Score de priorité (section 7.1). Calcul déterministe, explication fidèle au calcul.
import { reglagesScore } from "../config/reglages";

export interface EntreeScore {
  gravite: number; // 1 à 5
  nbSignalements: number; // déjà plafonné par navigateur
  distanceLieuSensibleM: number | null; // null : aucun lieu sensible connu
  nomLieuSensible?: string | null; // « une école », « un arrêt de bus »…
  joursDepuisSignalement: number;
}

export interface ResultatScore {
  score: number;
  facteurs: { danger: number; signalements: number; lieu: number; anciennete: number };
  points: { danger: number; signalements: number; lieu: number; anciennete: number };
  explication: string;
}

const borne = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));

export function calculerScore(e: EntreeScore, r = reglagesScore): ResultatScore {
  const gravite = borne(Math.round(e.gravite), 1, 5);
  const facteurs = {
    danger: (gravite - 1) / 4,
    signalements: Math.min(Math.max(0, e.nbSignalements), r.signalementsMax) / r.signalementsMax,
    lieu:
      e.distanceLieuSensibleM === null
        ? 0
        : borne((r.lieuNulM - e.distanceLieuSensibleM) / (r.lieuNulM - r.lieuPleinM), 0, 1),
    anciennete: Math.min(Math.max(0, e.joursDepuisSignalement), r.ancienneteMaxJours) / r.ancienneteMaxJours,
  };
  const points = {
    danger: r.poids.danger * facteurs.danger,
    signalements: r.poids.signalements * facteurs.signalements,
    lieu: r.poids.lieu * facteurs.lieu,
    anciennete: r.poids.anciennete * facteurs.anciennete,
  };
  const score = Math.round(points.danger + points.signalements + points.lieu + points.anciennete);
  return { score, facteurs, points, explication: expliquer(gravite, e, facteurs, score) };
}

/** L'explication ne cite que ce qui pèse vraiment dans le calcul, dans l'ordre de son poids. */
function expliquer(gravite: number, e: EntreeScore, f: ResultatScore["facteurs"], score: number): string {
  const morceaux: { poids: number; texte: string }[] = [];
  const motDanger = gravite >= 5 ? "danger immédiat" : gravite === 4 ? "danger élevé" : gravite === 3 ? "danger modéré" : "danger faible";
  morceaux.push({ poids: f.danger * 50 + 0.1, texte: motDanger });
  if (f.lieu > 0 && e.distanceLieuSensibleM !== null)
    // nomLieuSensible commence toujours par « un » ou « une » : « d'une école », « d'un arrêt de bus ».
    morceaux.push({ poids: f.lieu * 20, texte: `à ${Math.round(e.distanceLieuSensibleM)} m d'${e.nomLieuSensible ?? "un lieu sensible"}` });
  if (e.nbSignalements > 1) morceaux.push({ poids: f.signalements * 20, texte: `${e.nbSignalements} signalements` });
  if (e.joursDepuisSignalement >= 7) morceaux.push({ poids: f.anciennete * 10, texte: `signalé il y a ${Math.round(e.joursDepuisSignalement)} jours` });
  const tete = score >= 60 ? "Prioritaire" : score >= 35 ? "À planifier" : "Peut attendre";
  return `${tete} : ${morceaux.sort((a, b) => b.poids - a.poids).map((m) => m.texte).join(", ")}`;
}

/** Plafond par navigateur : un même navigateur compte au plus N fois sur un incident. */
export function compterSignalements(navigateurs: string[], plafond = reglagesScore.plafondParNavigateur): number {
  const parNav = new Map<string, number>();
  for (const n of navigateurs) parNav.set(n, (parNav.get(n) ?? 0) + 1);
  let total = 0;
  for (const v of parNav.values()) total += Math.min(v, plafond);
  return total;
}
