// Vitesses apprises : chaque trajet GPS corrige l'hypothèse de vitesse du type de voie emprunté.
// Apprentissage statistique (moyenne bayésienne), pas un modèle de langage : peu de mesures = on reste près de l'hypothèse.
import { reglagesApprentissage as r, vitessesParVoie } from "../config/reglages";
import { facteurLimitation, type Graphe } from "./graphe";
import { distanceM, type Position } from "./geo";

/** Cumul par type de voie. Ni agent, ni date, ni position : on ne peut pas retrouver un trajet. */
export type Mesures = Record<string, { distanceM: number; dureeS: number }>;
export interface PointTrajet { p: Position; t: number } // t en secondes

/** Vitesses à utiliser : hypothèse et mesures, pondérées par la distance mesurée. */
export function vitessesApprises(mesures: Mesures): Record<string, number> {
  return Object.fromEntries(
    Object.entries(vitessesParVoie).map(([voie, hypothese]) => {
      const x = mesures[voie];
      if (!x) return [voie, hypothese];
      const d0 = r.distanceAprioriM;
      const kmh = ((d0 + x.distanceM) / (d0 / (hypothese / 3.6) + x.dureeS)) * 3.6;
      return [voie, Math.min(hypothese * r.ecartMax, Math.max(hypothese / r.ecartMax, kmh))];
    }),
  );
}

/** Lit un morceau de trajet. Écarte les pertes de signal, les sauts impossibles, les pauses et les voies trop loin. */
export function mesurer(points: PointTrajet[], graphe: Graphe): Mesures {
  const res: Mesures = {};
  let immobileS = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const dt = b.t - a.t;
    const d = distanceM(a.p, b.p);
    if (dt <= 0 || dt > r.trouMaxS || d / dt > 130 / 3.6) {
      immobileS = 0;
      continue;
    }
    if (d / dt < 0.8) {
      immobileS += dt; // tremblement du GPS à l'arrêt : le temps compte, pas la distance
      continue;
    }
    const attente = immobileS <= r.arretMaxS ? immobileS : 0;
    immobileS = 0;
    const milieu: Position = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2];
    const proche = graphe.tronconProche(milieu, r.rayonVoieM);
    const rue = proche && graphe.troncons[proche.index];
    const voie = rue?.categorie;
    if (!rue || !voie || rue.acces_restreint || voie === "pedestrian" || !(voie in vitessesParVoie)) continue; // zone piétonne : souvent à pied
    const x = (res[voie] ??= { distanceM: 0, dureeS: 0 });
    x.distanceM += d;
    // Ramené à la limitation habituelle du type : rouler à 60 sur une route à 80 ne dit pas qu'on roule à 60 en ville.
    x.dureeS += (dt + attente) * facteurLimitation(voie, rue.limite_kmh);
  }
  return res;
}

export function cumuler(a: Mesures, b: Mesures): Mesures {
  const res: Mesures = { ...a };
  for (const [voie, x] of Object.entries(b)) res[voie] = { distanceM: (a[voie]?.distanceM ?? 0) + x.distanceM, dureeS: (a[voie]?.dureeS ?? 0) + x.dureeS };
  return res;
}

export const kmMesures = (m: Mesures) => Math.round(Object.values(m).reduce((s, x) => s + x.distanceM, 0) / 1000);
