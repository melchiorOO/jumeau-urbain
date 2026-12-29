// Le jumeau : état d'un incident à une date, fraîcheur, santé des tronçons (sections 5.2 à 5.4).
import { reglagesFraicheur, reglagesSante } from "../config/reglages";
import { estOuvert, type Statut } from "./statuts";

/** Chaque événement porte l'état de l'incident APRÈS lui : l'état à une date est celui du dernier événement. */
export interface Evenement {
  incidentId: string;
  type: string; // signale, confirme, aggrave, pris_en_charge, repare, passage_oui, passage_non, statut, gravite…
  date: string; // ISO
  statut: Statut;
  gravite: number;
  nbSignalements?: number;
}

export interface EtatIncident {
  statut: Statut;
  gravite: number;
  nbSignalements: number;
  derniereConfirmation: string;
}

/** Recompose l'état de chaque incident à une date donnée, à partir du journal. */
export function etatsALaDate(evenements: Evenement[], date: Date): Map<string, EtatIncident> {
  const t = date.getTime();
  const tri = [...evenements].sort((a, b) => a.date.localeCompare(b.date));
  const res = new Map<string, EtatIncident>();
  for (const e of tri) {
    if (new Date(e.date).getTime() > t) break;
    const prec = res.get(e.incidentId);
    const confirme = ["signale", "confirme", "passage_oui", "aggrave"].includes(e.type);
    res.set(e.incidentId, {
      statut: e.statut,
      gravite: e.gravite,
      nbSignalements: e.nbSignalements ?? prec?.nbSignalements ?? 1,
      derniereConfirmation: confirme || !prec ? e.date : prec.derniereConfirmation,
    });
  }
  return res;
}

export function joursEntre(a: Date | string, b: Date | string): number {
  return (new Date(b).getTime() - new Date(a).getTime()) / 86_400_000;
}

/** « À revérifier » au-delà de 14 jours sans confirmation. */
export function fraicheur(derniereConfirmation: string, maintenant: Date): { jours: number; aReverifier: boolean; texte: string } {
  const jours = Math.max(0, joursEntre(derniereConfirmation, maintenant));
  const j = Math.floor(jours);
  const texte = j === 0 ? "confirmé aujourd'hui" : j === 1 ? "confirmé hier" : `confirmé il y a ${j} jours`;
  return { jours, aReverifier: jours > reglagesFraicheur.aRevérifierApresJours, texte };
}

export interface IncidentPourSante {
  statut: string;
  gravite: number;
  categorie: string;
  resoluLe?: string | null;
}

export interface SanteTroncon {
  observe: boolean;
  sante: number | null; // null : non observé
  detail: { libelle: string; points: number }[];
}

/**
 * Indice de santé d'un tronçon. Indice de l'équipe, pas une mesure officielle de la chaussée.
 * Un tronçon sans aucune donnée est « non observé », jamais « en bon état ».
 */
export function santeTroncon(incidents: IncidentPourSante[], passages: number, maintenant: Date, r = reglagesSante): SanteTroncon {
  if (incidents.length === 0 && passages === 0) return { observe: false, sante: null, detail: [] };
  const detail: { libelle: string; points: number }[] = [{ libelle: "Point de départ", points: 100 }];
  for (const i of incidents)
    if (estOuvert(i.statut)) detail.push({ libelle: `Incident ouvert, gravité ${i.gravite}`, points: -(r.penaliteParGravite[i.gravite] ?? 0) });
  // Réparations répétées du même type sur 12 mois : 5 points chacune au-delà de la première, 25 au plus.
  const parType = new Map<string, number>();
  for (const i of incidents)
    if (i.statut === "resolu" && i.resoluLe && joursEntre(i.resoluLe, maintenant) <= r.fenetreReparationsJours)
      parType.set(i.categorie, (parType.get(i.categorie) ?? 0) + 1);
  let penRep = 0;
  for (const [, n] of parType) if (n > 1) penRep += (n - 1) * r.penaliteReparation;
  penRep = Math.min(penRep, r.penaliteReparationMax);
  if (penRep > 0) detail.push({ libelle: "Réparations répétées du même type sur 12 mois", points: -penRep });
  const brut = detail.reduce((s, d) => s + d.points, 0);
  return { observe: true, sante: Math.max(0, Math.min(100, brut)), detail };
}

/** Couleur d'état d'un tronçon (jamais la couleur seule : le chiffre l'accompagne à l'écran). */
export function classeSante(sante: number | null): "non_observe" | "bon" | "moyen" | "mauvais" {
  if (sante === null) return "non_observe";
  if (sante >= 80) return "bon";
  if (sante >= 50) return "moyen";
  return "mauvais";
}
