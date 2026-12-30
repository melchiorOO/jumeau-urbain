// Données lues par l'assistant de la mairie. La réponse est calculée par des règles (domaine/assistant.ts) :
// rien ne part vers une IA extérieure.
import { repondre, type Donnees } from "../domaine/assistant";
import { libellesEvenement } from "../domaine/evenements";
import type { ResultatTournee } from "../domaine/tournee";
import { actionsRecentes } from "./actions";
import { listeAgents } from "./agents";
import { tousIncidents } from "./incidents";
import { listeTournees } from "./tournees";
import { ville } from "./ville";
import { vueAgent } from "./vues";

const MAX_ACTIONS = 1000;

export async function repondreAssistant(question: string) {
  const v = await ville();
  const maintenant = new Date();
  const [incidents, agents, tournees, actions] = await Promise.all([tousIncidents(v.slug), listeAgents(), listeTournees(), actionsRecentes(v.slug, MAX_ACTIONS)]);
  const donnees: Donnees = {
    maintenant,
    agents,
    incidents: incidents.map((i) => ({ ...vueAgent(i, maintenant), rue: (i.tronconId && v.tronconsParId.get(i.tronconId)?.properties.nom) || null })),
    tournees: tournees.map((t) => ({ id: t.id, equipe: t.equipe, statut: t.statut, date: t.jour, arrets: (t.actuelle as ResultatTournee).arrets.map((a) => a.incidentId) })),
    actions: actions.map((a) => ({ date: a.date, type: a.type, libelle: libellesEvenement[a.type] ?? a.type, description: a.description, incidentId: a.incidentId })),
  };
  return { ...repondre(question, donnees), simulee: true };
}
