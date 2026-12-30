// Actions de l'agent sur sa tournée, gardées sur le téléphone s'il n'y a pas de réseau.
import { envoyerOuGarder } from "./file-attente";

export const validerTache = (tourneeId: string, incidentId: string, faite: boolean) =>
  envoyerOuGarder(`/api/tournees/${tourneeId}`, "PATCH", { action: "tache", incidentId, faite }, faite ? "Tâche faite" : "Tâche à refaire");

export const terminerTournee = (tourneeId: string) =>
  envoyerOuGarder<{ faites: number; restantes: number }>(`/api/tournees/${tourneeId}`, "PATCH", { action: "terminer" }, "Fin de tournée");
