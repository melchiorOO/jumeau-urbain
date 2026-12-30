// Pas d'agent « eau » : ces incidents sont transmis à l'organisme compétent, pas traités par la mairie.
// Six agents fictifs et leurs semaines, pour la démonstration. Aucun nom de personne : « Agent 1 » à « Agent 6 ».
import { schema } from "./db";
import type { CodeCategorie } from "../domaine/categories";

const SEMAINE = [1, 2, 3, 4, 5];
const equipe: { metier: string; services: CodeCategorie[]; jours: number[]; debut: string; fin: string; activites: { titre: string; jours: number[]; debut: string; fin: string }[] }[] = [
  { metier: "Voirie", services: ["voirie"], jours: SEMAINE, debut: "08:00", fin: "16:00", activites: [{ titre: "Contrôle des chantiers", jours: [2, 4], debut: "14:00", fin: "16:00" }] },
  { metier: "Propreté", services: ["dechets", "tags", "nuisances"], jours: [1, 2, 4, 5, 6], debut: "07:00", fin: "15:00", activites: [{ titre: "Nettoyage après le marché", jours: [6], debut: "13:00", fin: "15:00" }] },
  { metier: "Espaces verts", services: ["espaces_verts"], jours: SEMAINE, debut: "08:00", fin: "16:00", activites: [{ titre: "Arrosage et tonte des parcs", jours: [1, 3, 5], debut: "08:00", fin: "10:00" }] },
  { metier: "Éclairage", services: ["eclairage"], jours: SEMAINE, debut: "09:00", fin: "17:00", activites: [{ titre: "Relève des lampadaires", jours: [3], debut: "15:00", fin: "17:00" }] },
  { metier: "Mobilier urbain", services: ["mobilier"], jours: SEMAINE, debut: "08:00", fin: "16:00", activites: [{ titre: "Contrôle des aires de jeux", jours: [2], debut: "08:00", fin: "11:00" }] },
  { metier: "Polyvalent", services: ["voirie", "dechets", "mobilier", "espaces_verts"], jours: [3, 4, 5, 6, 7], debut: "08:00", fin: "16:00", activites: [{ titre: "Installation du marché", jours: [6], debut: "08:00", fin: "09:00" }] },
];

export function agentsDemo(ville: string): { agents: (typeof schema.agents.$inferInsert)[]; activites: (typeof schema.activites.$inferInsert)[] } {
  return {
    agents: equipe.map((a, k) => ({ id: `agent-${k + 1}`, ville, nom: `Agent ${k + 1}`, metier: a.metier, services: a.services, horaires: { jours: a.jours, debut: a.debut, fin: a.fin }, origine: "synthetique" })),
    activites: equipe.flatMap((a, k) => a.activites.map((x, n) => ({ id: `agent-${k + 1}-activite-${n + 1}`, agentId: `agent-${k + 1}`, titre: x.titre, jours: x.jours, date: null, debut: x.debut, fin: x.fin, origine: "synthetique" }))),
  };
}
