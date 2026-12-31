// La liste du matin : même calcul que les tournées, pour une journée, avec la raison de chaque arrêt.
import { reglagesMatin } from "../config/reglages";
import { construireTournee, type CandidatTournee } from "../domaine/tournee";
import { grapheAJour } from "./itineraires";
import { lireReglagesTournees } from "./reglages-tournees";
import { CATEGORIE_A_CLASSER, incidentsOuverts } from "./incidents";
import { candidats, incidentsReserves } from "./tournees";
import { ville } from "./ville";
import type { Position } from "../domaine/geo";

export type Motif = "danger" | "priorite" | "ensuite" | "verifier";
export interface LigneMatin { incidentId: string; ordre: number; motif: Motif; raison: string }
/** Hors compétence de la mairie (fuite d'eau…) : pas dans la tournée, mais jamais passé sous silence. */
export interface AilleursMatin { incidentId: string; organisme: string | null; transmis: boolean }
export interface ListeDuMatin { astreinte: string[]; ailleurs: AilleursMatin[]; aClasser: number; lignes: LigneMatin[]; enAttente: number; dejaConfies: number; trace: Position[]; depot: Position }

const SCORE_A_PLANIFIER = 35; // même seuil que « À planifier » dans domaine/score.ts

function motifDe(c: CandidatTournee): Motif {
  if (c.gravite >= 4) return "danger";
  if (c.aReverifier) return "verifier";
  return c.score >= SCORE_A_PLANIFIER ? "priorite" : "ensuite";
}

/** « À planifier : danger modéré, 4 signalements » devient « Danger modéré, 4 signalements ». */
function raisonDe(c: CandidatTournee) {
  const texte = c.explication.split(" : ").slice(1).join(" : ") || c.explication;
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

export async function listeDuMatin(): Promise<ListeDuMatin> {
  const v = await ville();
  const [{ depot, heureDebut }, tous, reserves, ouverts] = await Promise.all([lireReglagesTournees(), candidats(null), incidentsReserves(), incidentsOuverts(v.slug)]);
  const libres = tous.filter((c) => !reserves.has(c.id));
  const parId = new Map(libres.map((c) => [c.id, c]));
  const t = construireTournee({ depot: depot.position, heureDebut, dureeDisponibleMin: reglagesMatin.dureeMin, candidats: libres, arretsMax: reglagesMatin.arretsMax, sansLimiteDetour: libres.length <= reglagesMatin.arretsMax }, await grapheAJour(v));
  return {
    astreinte: t.alertesAstreinte.map((a) => a.incidentId),
    ailleurs: ouverts.filter((i) => i.horsMairie).sort((a, b) => b.gravite - a.gravite).map((i) => ({ incidentId: i.id, organisme: i.organismeNom, transmis: i.statut === "transmis" })),
    aClasser: ouverts.filter((i) => !i.horsMairie && i.categorie === CATEGORIE_A_CLASSER).length,
    lignes: t.arrets.map((a) => {
      const c = parId.get(a.incidentId)!;
      return { incidentId: a.incidentId, ordre: a.ordre, motif: motifDe(c), raison: raisonDe(c) };
    }),
    enAttente: libres.length - t.arrets.length - t.alertesAstreinte.length,
    dejaConfies: tous.length - libres.length,
    trace: t.trace,
    depot: depot.position,
  };
}
