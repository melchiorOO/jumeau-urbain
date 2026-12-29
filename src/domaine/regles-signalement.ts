// Doublons, règle des 24 h, rattachement au lieu (section 9, étapes 6 et 7).
import { reglagesSignalement } from "../config/reglages";
import { distanceM, type Position } from "./geo";

export interface IncidentPourDoublon {
  id: string;
  categorie: string;
  statut: string;
  position: Position;
}

const STATUTS_CLOS = new Set(["resolu", "rejete"]);

/** Même catégorie, incident non résolu, à moins de 30 m : on rattache au plus proche. */
export function trouverDoublon<T extends IncidentPourDoublon>(
  categorie: string,
  position: Position,
  incidents: T[],
  rayonM = reglagesSignalement.rayonDoublonM,
): T | null {
  let meilleur: T | null = null;
  let dMin = Infinity;
  for (const i of incidents) {
    if (i.categorie !== categorie || STATUTS_CLOS.has(i.statut)) continue;
    const d = distanceM(position, i.position);
    if (d < rayonM && d < dMin) {
      dMin = d;
      meilleur = i;
    }
  }
  return meilleur;
}

/** Le même navigateur a-t-il déjà signalé CET incident dans les dernières 24 h ? */
export function dejaSignaleRecemment(
  datesSignalementsDuNavigateurSurIncident: Date[],
  maintenant: Date,
  delaiH = reglagesSignalement.delaiMemeIncidentH,
): boolean {
  return datesSignalementsDuNavigateurSurIncident.some((d) => maintenant.getTime() - d.getTime() < delaiH * 3_600_000);
}

export interface LieuSensible {
  id: string;
  type: string;
  nom: string | null;
  position: Position;
}

export const phraseLieu: Record<string, string> = {
  ecole: "une école",
  hopital: "un hôpital",
  arret_bus: "un arrêt de bus",
  gymnase: "un gymnase",
  piscine: "une piscine",
};

/** Lieu sensible le plus proche (pour le facteur « lieu » du score). */
export function lieuSensibleLePlusProche(position: Position, lieux: LieuSensible[]): { lieu: LieuSensible; distanceM: number } | null {
  let res: { lieu: LieuSensible; distanceM: number } | null = null;
  for (const l of lieux) {
    const d = distanceM(position, l.position);
    if (!res || d < res.distanceM) res = { lieu: l, distanceM: d };
  }
  return res;
}
