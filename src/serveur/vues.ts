// Ce que chaque rôle a le droit de voir. L'habitant ne voit jamais gravité, score, ni données d'autres personnes.
import { categorie as infoCategorie } from "../domaine/categories";
import { fraicheur } from "../domaine/jumeau";
import { libellesStatut, etapeSuivi, type Statut } from "../domaine/statuts";
import { scoreIncident, CATEGORIE_A_CLASSER, type Incident } from "./incidents";

export interface IncidentVueAgent {
  id: string;
  categorie: string;
  libelleCategorie: string;
  titre: string | null;
  description: string;
  gravite: number;
  raisonGravite: string | null;
  confiance: number;
  nbSignalements: number;
  score: number;
  explication: string;
  organisme: string | null;
  organismeAConfirmer: boolean;
  horsMairie: boolean;
  tronconId: string | null;
  equipementId: string | null;
  statut: string;
  libelleStatut: string;
  position: [number, number];
  origine: string;
  analyseSimulee: boolean;
  aPhoto: boolean;
  aPhotoReparation: boolean;
  derniereConfirmation: string;
  fraicheur: string;
  aReverifier: boolean;
  creeLe: string;
  majLe: string;
  resoluLe: string | null;
  energie: unknown;
  lieuSensible: string | null;
  lieuSensibleDistanceM: number | null;
  nbPassages: number;
}

export function vueAgent(i: Incident, maintenant = new Date(), nbPassages = 0): IncidentVueAgent {
  const s = scoreIncident(i, maintenant);
  const f = fraicheur(i.derniereConfirmation, maintenant);
  return {
    id: i.id,
    categorie: i.categorie,
    libelleCategorie: i.categorie === CATEGORIE_A_CLASSER ? "À classer" : infoCategorie(i.categorie)?.court ?? i.categorie,
    titre: i.titre,
    description: i.description,
    gravite: i.gravite,
    raisonGravite: i.raisonGravite,
    confiance: i.confiance,
    nbSignalements: i.nbSignalements,
    score: s.score,
    explication: s.explication,
    organisme: i.organismeNom,
    organismeAConfirmer: i.organismeAConfirmer,
    horsMairie: i.horsMairie,
    tronconId: i.tronconId,
    equipementId: i.equipementId,
    statut: i.statut,
    libelleStatut: libellesStatut[i.statut as Statut] ?? i.statut,
    position: [i.lon, i.lat],
    origine: i.origine,
    analyseSimulee: i.analyseSimulee,
    aPhoto: !!i.photoId,
    aPhotoReparation: !!i.photoReparationId,
    derniereConfirmation: i.derniereConfirmation,
    fraicheur: f.texte,
    aReverifier: f.aReverifier && i.statut !== "resolu" && i.statut !== "rejete",
    creeLe: i.creeLe,
    majLe: i.majLe,
    resoluLe: i.resoluLe,
    energie: i.energie,
    lieuSensible: i.lieuSensibleNom,
    lieuSensibleDistanceM: i.lieuSensibleDistanceM,
    nbPassages,
  };
}

/** Vue habitant d'un suivi : étapes et messages, rien d'autre. */
export function vueSuivi(statut: Statut | null, categorieConfirmee: string | null, notifications: { date: string; texte: string }[]) {
  const etape = statut ? etapeSuivi(statut) : { etape: 1, libelle: "Enregistré" };
  return {
    etape: etape.etape,
    libelle: etape.libelle,
    type: categorieConfirmee ? infoCategorie(categorieConfirmee)?.libelle ?? null : null,
    notifications,
  };
}
