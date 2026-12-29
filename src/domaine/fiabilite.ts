// Fiabilité de l'analyse : part des signalements bien classés du premier coup (indicateur mesurable au test terrain).
// On compte séparément l'analyse simulée et la vraie IA : seule la seconde mesure un modèle.

export interface SignalementPourFiabilite {
  categorieIa: string | null; // catégorie proposée par l'analyse (null : non reconnue)
  categorieConfirmee: string | null; // choix de l'habitant (« Oui » ou correction)
  categorieFinale: string | null; // catégorie de l'incident après correction éventuelle d'un agent
  simulee: boolean;
}

export interface Fiabilite {
  total: number;
  /** L'habitant a répondu « Oui » à « On a compris : … » */
  confirmesParHabitant: number;
  /** Après vérification par les agents, la catégorie de départ était la bonne. */
  justesApresAgents: number;
  nonReconnus: number;
  tauxHabitant: number | null;
  tauxFinal: number | null;
}

function mesurer(l: SignalementPourFiabilite[]): Fiabilite {
  const avecReponse = l.filter((s) => s.categorieConfirmee !== null);
  const confirmes = avecReponse.filter((s) => s.categorieIa !== null && s.categorieIa === s.categorieConfirmee).length;
  const avecFinale = l.filter((s) => s.categorieFinale !== null && s.categorieFinale !== "a_classer");
  const justes = avecFinale.filter((s) => s.categorieIa === s.categorieFinale).length;
  return {
    total: l.length,
    confirmesParHabitant: confirmes,
    justesApresAgents: justes,
    nonReconnus: l.filter((s) => s.categorieIa === null).length,
    tauxHabitant: avecReponse.length ? confirmes / avecReponse.length : null,
    tauxFinal: avecFinale.length ? justes / avecFinale.length : null,
  };
}

export function fiabilite(l: SignalementPourFiabilite[]) {
  return { ia: mesurer(l.filter((s) => !s.simulee)), simulee: mesurer(l.filter((s) => s.simulee)) };
}
