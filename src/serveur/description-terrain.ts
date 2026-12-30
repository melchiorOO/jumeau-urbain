// Correction d'une fiche à partir de ce que l'agent a vu. L'analyse est simulée par des règles de mots
// (domaine/description-terrain.ts) : le texte ne part vers aucune IA.
import { analyserDescription } from "../domaine/description-terrain";
import { corrigerIncident } from "./incidents";
import { vueAgent } from "./vues";

export async function decrireProbleme(id: string, texte: string, auteur: "agent" | "mairie") {
  const incident = vueAgent(await corrigerIncident(id, analyserDescription(texte), auteur, { texte }));
  return { simulee: true, description: incident.description, type: incident.libelleCategorie, gravite: incident.gravite };
}
