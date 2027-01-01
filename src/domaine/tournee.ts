// La tournée du jour (section 7.2) : ordonnée, expliquée, modifiable.
import { dureesIntervention, reglagesTournee } from "../config/reglages";
import { meilleurOrdre } from "./optimisation";
import { matriceDistances, type Graphe, type MatriceDistances } from "./graphe";
import type { Position } from "./geo";

export interface CandidatTournee {
  id: string;
  position: Position;
  categorie: string;
  gravite: number;
  score: number;
  explication: string;
  aReverifier: boolean;
  joursSansConfirmation?: number;
}

export interface EntreeTournee {
  depot: Position;
  heureDebut: string; // "08:00"
  dureeDisponibleMin: number;
  candidats: CandidatTournee[];
  arretsMax?: number; // par défaut reglagesTournee.arretsMax
  /** Arrêts déjà choisis (répartis entre agents, ou trop peu nombreux pour trier) : aucun n'est écarté pour son détour. */
  sansLimiteDetour?: boolean;
}

export interface ArretTournee {
  incidentId: string;
  ordre: number;
  raison: string;
  distanceDepuisPrecedentM: number;
  arriveeEstimee: string; // "08:42"
  dureeInterventionMin: number;
}

export interface ResultatTournee {
  arrets: ArretTournee[];
  trace: Position[];
  distanceTotaleM: number;
  dureeTotaleMin: number;
  distanceAllersRetoursM: number; // mêmes interventions faites chacune en aller-retour depuis le dépôt
  nonRetenus: { incidentId: string; raison: string }[];
  alertesAstreinte: { incidentId: string; raison: string }[];
  distancesApproximatives: boolean;
}

export const dureeArret = (c: CandidatTournee) => (c.aReverifier && c.gravite < 4 ? dureesIntervention.reverification : dureesIntervention[c.categorie] ?? 20);

function heurePlus(debut: string, minutes: number) {
  const [h, m] = debut.split(":").map(Number);
  const t = Math.round(h * 60 + m + minutes);
  return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** Évalue un ordre donné : 0 = dépôt, 1..n = candidats. Sert aussi après une modification humaine. */
function evaluer(ordre: number[], cands: CandidatTournee[], m: MatriceDistances) {
  let dist = 0, temps = 0, prec = 0;
  const arrivees: number[] = [];
  for (const k of ordre) {
    const seg = m.distance(prec, k);
    dist += seg;
    temps += m.duree(prec, k);
    arrivees.push(temps);
    temps += dureeArret(cands[k - 1]);
    prec = k;
  }
  if (ordre.length) {
    dist += m.distance(prec, 0);
    temps += m.duree(prec, 0);
  }
  return { dist, temps, arrivees };
}

/** Meilleure position d'insertion d'un candidat dans un ordre : surcoût en mètres. */
function meilleureInsertion(ordre: number[], k: number, m: MatriceDistances) {
  let best = { pos: 0, surcout: Infinity };
  for (let p = 0; p <= ordre.length; p++) {
    const a = p === 0 ? 0 : ordre[p - 1];
    const b = p === ordre.length ? 0 : ordre[p];
    const s = m.distance(a, k) + m.distance(k, b) - m.distance(a, b);
    if (s < best.surcout) best = { pos: p, surcout: s };
  }
  return best;
}

export function construireTournee(e: EntreeTournee, graphe: Graphe | null): ResultatTournee {
  const alertesAstreinte = e.candidats
    .filter((c) => c.gravite >= 5)
    .map((c) => ({ incidentId: c.id, raison: "Danger immédiat : hors tournée, alerte envoyée à l'astreinte (simulée)." }));
  // Triés par identifiant : à égalité parfaite entre deux ordres, le résultat ne dépend pas de l'ordre d'arrivée.
  const parPriorite = e.candidats.filter((c) => c.gravite < 5).sort((a, b) => Number(b.gravite === 4) - Number(a.gravite === 4) || b.score - a.score || (a.id < b.id ? -1 : 1));
  // Chaque candidat coûte un calcul d'itinéraire : au-delà, les moins prioritaires attendent la prochaine tournée.
  const cands = parPriorite.slice(0, reglagesTournee.candidatsMax).sort((a, b) => (a.id < b.id ? -1 : 1));
  const enTrop = parPriorite.slice(reglagesTournee.candidatsMax);
  if (cands.length === 0) return vide(e, alertesAstreinte);

  const m = matriceDistances([e.depot, ...cands.map((c) => c.position)], graphe);
  const arretsMax = e.arretsMax ?? reglagesTournee.arretsMax;
  const services = [0, ...cands.map(dureeArret)];
  const dangers = [false, ...cands.map((c) => c.gravite === 4)];
  const ranger = (ks: number[], poids: number) => meilleurOrdre(ks, m, services, dangers, poids);
  /** Le trajet le plus rapide passant par ces arrêts, s'il tient dans la durée. */
  const essayer = (ks: number[]): number[] | null => {
    if (ks.length > arretsMax) return null;
    if (evaluer(ks, cands, m).temps <= e.dureeDisponibleMin) return ks;
    const rapide = ranger(ks, 0);
    return evaluer(rapide, cands, m).temps <= e.dureeDisponibleMin ? rapide : null;
  };
  const complet = (ordre: number[]) => ordre.length >= arretsMax;
  const raisons = new Map<number, string>();
  const nonRetenus: ResultatTournee["nonRetenus"] = enTrop.map((c) => ({ incidentId: c.id, raison: "Trop d'incidents ouverts : à prévoir dans une prochaine tournée." }));
  let ordre: number[] = [];

  const index = cands.map((_, i) => i + 1);
  const urgents = index.filter((k) => cands[k - 1].gravite === 4).sort((a, b) => cands[b - 1].score - cands[a - 1].score);
  const mineurs = index.filter((k) => cands[k - 1].gravite < 4 && !cands[k - 1].aReverifier).sort((a, b) => cands[b - 1].score - cands[a - 1].score);
  const aReverifier = index.filter((k) => cands[k - 1].gravite < 4 && cands[k - 1].aReverifier);

  // 1. Gravité 4 d'abord, par score décroissant, tant que la durée le permet.
  for (const k of urgents) {
    const { pos } = meilleureInsertion(ordre, k, m);
    const essai = essayer([...ordre.slice(0, pos), k, ...ordre.slice(pos)]);
    if (essai) {
      ordre = essai;
      raisons.set(k, `Risque de blessure : à traiter en priorité. ${cands[k - 1].explication}.`);
    } else nonRetenus.push({ incidentId: cands[k - 1].id, raison: complet(ordre) ? `Gravité 4, mais la tournée a déjà ${arretsMax} arrêts : à prévoir dans la suivante, en premier.` : "Gravité 4, mais la durée disponible est dépassée : à prévoir demain en premier." });
  }

  // 2. Puis les petits incidents dont le détour reste raisonnable, puis les incidents à revérifier.
  const ajouterSiSurLeChemin = (k: number, type: "mineur" | "reverif") => {
    const { pos, surcout } = meilleureInsertion(ordre, k, m);
    const c = cands[k - 1];
    if (!e.sansLimiteDetour && ordre.length > 0 && surcout > reglagesTournee.detourRaisonnableM) {
      nonRetenus.push({ incidentId: c.id, raison: `Détour trop long (${Math.round(surcout)} m).` });
      return;
    }
    const essai = essayer([...ordre.slice(0, pos), k, ...ordre.slice(pos)]);
    if (!essai) {
      nonRetenus.push({ incidentId: c.id, raison: complet(ordre) ? `La tournée a déjà ${arretsMax} arrêts.` : "La durée disponible est atteinte." });
      return;
    }
    ordre = essai;
    raisons.set(
      k,
      type === "reverif"
        ? `À revérifier : pas confirmé depuis ${Math.round(c.joursSansConfirmation ?? 15)} jours. Détour de ${Math.round(Math.max(0, surcout))} m.`
        : `Sur le chemin, détour de ${Math.round(Math.max(0, surcout))} m. ${c.explication}.`,
    );
  };
  for (const k of mineurs) ajouterSiSurLeChemin(k, "mineur");
  for (const k of aReverifier) ajouterSiSurLeChemin(k, "reverif");

  // 3. L'ordre final : le meilleur compromis entre conduite et attente des dangers ; s'il déborde, le plus rapide (il tient toujours).
  const compromis = ranger(ordre, reglagesTournee.poidsAttenteDanger);
  ordre = evaluer(compromis, cands, m).temps <= e.dureeDisponibleMin ? compromis : ranger(ordre, 0);

  return resultat(ordre, cands, m, e, raisons, nonRetenus, alertesAstreinte);
}

function resultat(
  ordre: number[],
  cands: CandidatTournee[],
  m: MatriceDistances,
  e: EntreeTournee,
  raisons: Map<number, string>,
  nonRetenus: ResultatTournee["nonRetenus"],
  alertesAstreinte: ResultatTournee["alertesAstreinte"],
): ResultatTournee {
  const ev = evaluer(ordre, cands, m);
  let prec = 0;
  let approx = false;
  const trace: Position[] = [];
  const arrets = ordre.map((k, i) => {
    const seg = m.distance(prec, k);
    approx ||= m.approximatif(prec, k);
    trace.push(...m.trace(prec, k));
    prec = k;
    return {
      incidentId: cands[k - 1].id,
      ordre: i + 1,
      raison: raisons.get(k) ?? "Ajouté à la main.",
      distanceDepuisPrecedentM: Math.round(seg),
      arriveeEstimee: heurePlus(e.heureDebut, ev.arrivees[i]),
      dureeInterventionMin: dureeArret(cands[k - 1]),
    };
  });
  if (ordre.length) {
    trace.push(...m.trace(prec, 0));
    approx ||= m.approximatif(prec, 0);
  }
  const allersRetours = ordre.reduce((s, k) => s + m.distance(0, k) + m.distance(k, 0), 0);
  return {
    arrets,
    trace,
    distanceTotaleM: Math.round(ev.dist),
    dureeTotaleMin: Math.round(ev.temps),
    distanceAllersRetoursM: Math.round(allersRetours),
    nonRetenus,
    alertesAstreinte,
    distancesApproximatives: approx,
  };
}

function vide(e: EntreeTournee, alertesAstreinte: ResultatTournee["alertesAstreinte"]): ResultatTournee {
  return { arrets: [], trace: [], distanceTotaleM: 0, dureeTotaleMin: 0, distanceAllersRetoursM: 0, nonRetenus: [], alertesAstreinte, distancesApproximatives: false };
}

/**
 * Recalcule distance et durée d'un ordre choisi par un humain (déplacer, retirer, ajouter).
 * Les raisons d'origine sont gardées ; un arrêt ajouté porte « Ajouté à la main ».
 */
export function recalculerTournee(
  e: EntreeTournee,
  ordreIds: string[],
  raisonsParId: Record<string, string>,
  graphe: Graphe | null,
): ResultatTournee {
  const cands = ordreIds.map((id) => e.candidats.find((c) => c.id === id)).filter((c): c is CandidatTournee => !!c);
  if (cands.length === 0) return vide(e, []);
  const m = matriceDistances([e.depot, ...cands.map((c) => c.position)], graphe);
  const raisons = new Map<number, string>();
  cands.forEach((c, i) => raisons.set(i + 1, raisonsParId[c.id] ?? "Ajouté à la main."));
  return resultat(cands.map((_, i) => i + 1), cands, m, e, raisons, [], []);
}
