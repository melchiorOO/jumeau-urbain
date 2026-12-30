// Qui fait quoi : répartit les incidents entre les agents disponibles. L'ordre des arrêts de chacun
// est ensuite calculé par construireTournee.
import type { CandidatTournee } from "./tournee";
import { distanceM } from "./geo";

export type ModeDistribution = "equilibre" | "metier";
export interface Destinataire { id: string; services: string[] }

/**
 * Du plus prioritaire au moins prioritaire, chaque incident va à l'agent qui a le moins d'arrêts ;
 * à égalité, à celui qui a déjà un arrêt tout près. En mode « métier », seuls les agents du service comptent.
 */
export function repartir(candidats: CandidatTournee[], agents: Destinataire[], mode: ModeDistribution, arretsMax: number) {
  const parts = new Map<string, CandidatTournee[]>(agents.map((a) => [a.id, []]));
  const restants: CandidatTournee[] = [];
  const proximite = (id: string, c: CandidatTournee) => Math.min(Infinity, ...parts.get(id)!.map((x) => distanceM(x.position, c.position)));
  for (const c of [...candidats].sort((a, b) => b.score - a.score)) {
    const possibles = agents
      .filter((a) => parts.get(a.id)!.length < arretsMax && (mode === "equilibre" || a.services.includes(c.categorie)))
      .sort((a, b) => parts.get(a.id)!.length - parts.get(b.id)!.length || proximite(a.id, c) - proximite(b.id, c) || 0);
    if (possibles[0]) parts.set(possibles[0].id, [...parts.get(possibles[0].id)!, c]);
    else restants.push(c);
  }
  return { parts, restants };
}
