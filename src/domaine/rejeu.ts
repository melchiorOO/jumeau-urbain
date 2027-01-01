// Le rejeu : de vraies demandes passées, traitées dans l'ordre d'arrivée puis dans l'ordre MiCiud. Calcul pur.
// Comparaison prudente : l'ordre d'arrivée profite lui aussi des doublons regroupés et du meilleur trajet dans chaque tournée.
import { reglagesTournee } from "../config/reglages";
import type { Position } from "./geo";
import { matriceDistances } from "./graphe";
import { joursEntre } from "./jumeau";
import { meilleurOrdre } from "./optimisation";
import { trouverDoublon } from "./regles-signalement";
import { calculerScore } from "./score";
import { construireTournee, type CandidatTournee } from "./tournee";

export interface DemandeRejouee { position: Position; categorie: string; type: string; gravite: number; date: string }

export interface BilanRejeu {
  demandes: number;
  problemes: number;
  doublons: number;
  dangers: number;
  rangDangerArrivee: number | null; // rang moyen d'un danger dans la file
  rangDangerMiciud: number | null;
  kmArrivee: number;
  kmMiciud: number;
  arretsParTournee: number;
}

const DUREE_SANS_LIMITE_MIN = 24 * 60; // seul le nombre d'arrêts limite une tournée rejouée
interface Probleme extends DemandeRejouee { id: string; statut: string; nb: number }

/** Même type, moins de 30 m : un seul problème, comme pour les signalements. */
export function regrouper(demandes: DemandeRejouee[]): Probleme[] {
  const problemes: Probleme[] = [];
  const parType = new Map<string, Probleme[]>();
  for (const d of [...demandes].sort((a, b) => a.date.localeCompare(b.date))) {
    const memes = parType.get(d.type) ?? [];
    const doublon = trouverDoublon(d.categorie, d.position, memes);
    if (doublon) {
      doublon.nb++;
      doublon.gravite = Math.max(doublon.gravite, d.gravite);
      continue;
    }
    const p = { ...d, id: String(problemes.length).padStart(6, "0"), statut: "nouveau", nb: 1 };
    problemes.push(p);
    parType.set(d.type, [...memes, p]);
  }
  return problemes;
}

function kmTournee(depot: Position, arrets: Position[]) {
  const m = matriceDistances([depot, ...arrets], null);
  const ordre = meilleurOrdre(arrets.map((_, i) => i + 1), m, [0, ...arrets.map(() => 0)], [false, ...arrets.map(() => false)], 0);
  return ordre.reduce((s, k, i) => s + m.distance(i ? ordre[i - 1] : 0, k), m.distance(ordre[ordre.length - 1], 0));
}

const rangMoyen = (ordre: Probleme[]) => {
  const rangs = ordre.flatMap((p, i) => (p.gravite >= 4 ? [i + 1] : []));
  return rangs.length ? Math.round(rangs.reduce((a, b) => a + b, 0) / rangs.length) : null;
};

export function rejouer(demandes: DemandeRejouee[], arretsParTournee = reglagesTournee.arretsMax): BilanRejeu {
  const arrivee = regrouper(demandes);
  const bilan = { demandes: demandes.length, problemes: arrivee.length, doublons: demandes.length - arrivee.length, dangers: arrivee.filter((p) => p.gravite >= 4).length, arretsParTournee };
  if (!arrivee.length) return { ...bilan, rangDangerArrivee: null, rangDangerMiciud: null, kmArrivee: 0, kmMiciud: 0 };
  const moyenne = (k: 0 | 1) => arrivee.reduce((s, p) => s + p.position[k], 0) / arrivee.length;
  const depot: Position = [moyenne(0), moyenne(1)];
  const fin = demandes.reduce((m, d) => (d.date > m ? d.date : m), "");

  let mArrivee = 0;
  for (let i = 0; i < arrivee.length; i += arretsParTournee) mArrivee += kmTournee(depot, arrivee.slice(i, i + arretsParTournee).map((p) => p.position));

  const parId = new Map(arrivee.map((p) => [p.id, p]));
  let restants: CandidatTournee[] = arrivee.map((p) => {
    const s = calculerScore({ gravite: p.gravite, nbSignalements: p.nb, distanceLieuSensibleM: null, joursDepuisSignalement: Math.max(0, joursEntre(p.date, fin)) });
    // Un danger immédiat part d'habitude à l'astreinte, hors tournée : ici il compte parmi les premiers arrêts.
    return { id: p.id, position: p.position, categorie: p.categorie, gravite: Math.min(4, p.gravite), score: s.score, explication: "", aReverifier: false };
  });
  const miciud: Probleme[] = [];
  let mMiciud = 0;
  while (restants.length) {
    const t = construireTournee({ depot, heureDebut: "08:00", dureeDisponibleMin: DUREE_SANS_LIMITE_MIN, candidats: restants, arretsMax: arretsParTournee }, null);
    if (!t.arrets.length) throw new Error("Rejeu : une tournée vide ne peut pas avancer.");
    const faits = new Set(t.arrets.map((a) => a.incidentId));
    mMiciud += t.distanceTotaleM;
    miciud.push(...t.arrets.map((a) => parId.get(a.incidentId)!));
    restants = restants.filter((c) => !faits.has(c.id));
  }
  const km = (m: number) => Math.round(m / 100) / 10;
  return { ...bilan, rangDangerArrivee: rangMoyen(arrivee), rangDangerMiciud: rangMoyen(miciud), kmArrivee: km(mArrivee), kmMiciud: km(mMiciud) };
}
