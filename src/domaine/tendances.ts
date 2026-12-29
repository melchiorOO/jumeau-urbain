// Cette semaine et cette année (section 7.3) : aggravations, pannes répétées, coûts, énergie.
// Toujours des estimations, présentées comme telles.
import { distanceM, type Position } from "./geo";
import { puissancesHypotheses } from "../config/reglages";

const JOUR = 86_400_000;

export interface Observation {
  date: string;
  gravite: number;
}

export type Aggravation =
  | { assez: false; observations: number }
  | { assez: true; observations: number; penteParJour: number; graviteActuelle: number; joursAvantSeuil: number | null; dateSeuil: string | null; texte: string };

/** Régression linéaire simple de la gravité dans le temps. Au moins 3 observations, sinon « pas assez de données ». */
export function estimerAggravation(obs: Observation[], maintenant: Date, seuil = 4): Aggravation {
  if (obs.length < 3) return { assez: false, observations: obs.length };
  const t0 = new Date(obs[0].date).getTime();
  const xs = obs.map((o) => (new Date(o.date).getTime() - t0) / JOUR);
  const ys = obs.map((o) => o.gravite);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0, den = 0;
  for (let k = 0; k < xs.length; k++) {
    num += (xs[k] - mx) * (ys[k] - my);
    den += (xs[k] - mx) ** 2;
  }
  const pente = den === 0 ? 0 : num / den;
  const actuelle = ys[ys.length - 1];
  if (actuelle >= seuil) return { assez: true, observations: obs.length, penteParJour: pente, graviteActuelle: actuelle, joursAvantSeuil: 0, dateSeuil: maintenant.toISOString(), texte: `Seuil ${seuil} déjà atteint.` };
  if (pente <= 0) return { assez: true, observations: obs.length, penteParJour: pente, graviteActuelle: actuelle, joursAvantSeuil: null, dateSeuil: null, texte: "Pas d'aggravation mesurée." };
  // Position de la droite aujourd'hui, puis temps restant jusqu'au seuil.
  const xAuj = (maintenant.getTime() - t0) / JOUR;
  const yAuj = my + pente * (xAuj - mx);
  const jours = Math.max(0, (seuil - Math.max(yAuj, actuelle)) / pente);
  const date = new Date(maintenant.getTime() + jours * JOUR);
  return {
    assez: true,
    observations: obs.length,
    penteParJour: pente,
    graviteActuelle: actuelle,
    joursAvantSeuil: Math.round(jours),
    dateSeuil: date.toISOString(),
    texte: `S'aggrave : gravité ${seuil} estimée vers le ${date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} (estimation sur ${obs.length} observations).`,
  };
}

export interface Reparation {
  id: string;
  categorie: string;
  tronconId: string | null;
  position: Position;
  resoluLe: string;
}

/** Au moins 3 réparations du même type en 6 mois sur un tronçon ou dans un rayon de 50 m : « Étudier une réfection ». */
export function pannesRepetees(reps: Reparation[], maintenant: Date, minimum = 3, fenetreJours = 182, rayonM = 50) {
  const recentes = reps.filter((r) => (maintenant.getTime() - new Date(r.resoluLe).getTime()) / JOUR <= fenetreJours);
  const groupes: Reparation[][] = [];
  const pris = new Set<string>();
  for (const r of recentes) {
    if (pris.has(r.id)) continue;
    const g = recentes.filter((x) => !pris.has(x.id) && x.categorie === r.categorie && ((r.tronconId && x.tronconId === r.tronconId) || distanceM(x.position, r.position) <= rayonM));
    if (g.length >= minimum) {
      g.forEach((x) => pris.add(x.id));
      groupes.push(g.sort((a, b) => a.resoluLe.localeCompare(b.resoluLe)));
    }
  }
  return groupes.map((g) => ({
    categorie: g[0].categorie,
    tronconId: g[0].tronconId,
    position: g[0].position,
    nombre: g.length,
    reparations: g,
    texte: `${g.length} réparations du même type en 6 mois : étudier une réfection plutôt que reboucher.`,
  }));
}

/** Coût cumulé des réparations face à une réfection. Sans chiffres de la mairie, on ne calcule rien. */
export function comparerCouts(nombreReparations: number, coutReparation: number | null, coutRefection: number | null) {
  if (coutReparation === null || coutRefection === null) return { calculable: false as const, texte: "Coûts à renseigner (hypothèse à remplacer par les chiffres de la mairie)." };
  const cumul = nombreReparations * coutReparation;
  // Au rythme observé, combien de réparations encore avant que la réfection soit rentable ?
  return {
    calculable: true as const,
    cumul,
    refection: coutRefection,
    texte: cumul >= coutRefection ? `Déjà ${cumul} € dépensés en réparations, plus que la réfection (${coutRefection} €).` : `${cumul} € dépensés ; la réfection (${coutRefection} €) devient rentable après ${Math.ceil(coutRefection / coutReparation)} réparations.`,
  };
}

export interface CasEnergie {
  type: string;
  puissance_cle: keyof typeof puissancesHypotheses;
  heures_par_jour: number;
}

/** Énergie = puissance × heures. Valeurs modifiables, marquées « hypothèse ». */
export function energieGaspillee(cas: CasEnergie, puissances = puissancesHypotheses) {
  const w = puissances[cas.puissance_cle] ?? 0;
  const kwhJour = (w * cas.heures_par_jour) / 1000;
  return { puissanceW: w, kwhJour, kwhAn: Math.round(kwhJour * 365) };
}
