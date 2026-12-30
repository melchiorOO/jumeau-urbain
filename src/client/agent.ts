// Ce que le téléphone de l'agent retient : qui il est, et si son service est commencé.
import { useEffect, useState } from "react";
import { applicationsGps, type ApplicationGps } from "@/domaine/navigation";
import { appeler } from "./api";

const CLE_AGENT = "ju_agent";
const CLE_SERVICE = "ju_service_commence";

export interface NomAgent { id: string; nom: string }
interface Moi { role: "agent" | "mairie"; agentId: string | null; nom: string | null }

/**
 * Qui est l'agent sur cette page. Un code agent ouvre une seule page, la sienne : le nom est verrouillé, pas de choix.
 * La mairie (droits d'agent, sans agent attitré) garde le choix, pour voir n'importe quelle tournée.
 */
export function useAgentCourant() {
  const [moi, setMoi] = useState<Moi | null | undefined>(undefined);
  const [agents, setAgents] = useState<NomAgent[]>([]);
  const [choisi, setChoisi] = useState<string | null>(() => (typeof window === "undefined" ? null : localStorage.getItem(CLE_AGENT)));
  useEffect(() => {
    appeler<Moi | null>("/api/session").then((s) => setMoi(s ?? null)).catch(() => setMoi(null));
  }, []);
  const verrouille = moi?.role === "agent" && !!moi.agentId;
  useEffect(() => {
    if (moi && !verrouille) appeler<NomAgent[]>("/api/agents?noms").then(setAgents).catch(() => setAgents([]));
  }, [moi, verrouille]);
  const agentId = verrouille ? moi!.agentId : (agents.some((a) => a.id === choisi) ? choisi : agents[0]?.id ?? null);
  const nom = verrouille ? moi!.nom : agents.find((a) => a.id === agentId)?.nom ?? null;
  return {
    verrouille,
    agents: verrouille ? [] : agents,
    agentId,
    nom,
    choisir: (id: string) => {
      localStorage.setItem(CLE_AGENT, id);
      setChoisi(id);
    },
  };
}

/** Le service dure le temps de l'onglet : recharger la page ne redemande pas de glisser, relancer l'app si. */
export function useServiceCommence() {
  const [commence, setCommence] = useState(() => typeof window !== "undefined" && sessionStorage.getItem(CLE_SERVICE) === "1");
  return {
    commence,
    commencer: () => {
      sessionStorage.setItem(CLE_SERVICE, "1");
      setCommence(true);
    },
  };
}

/** Application GPS préférée, retenue sur ce téléphone pour chaque agent : un téléphone peut être partagé. */
const cleGps = (agentId: string | null) => `ju_gps_${agentId ?? "agent"}`;
export function lireApplicationGps(agentId: string | null): ApplicationGps | null {
  const x = typeof window === "undefined" ? null : localStorage.getItem(cleGps(agentId));
  return applicationsGps.find((a) => a.id === x)?.id ?? null;
}
export const noterApplicationGps = (agentId: string | null, id: ApplicationGps) => localStorage.setItem(cleGps(agentId), id);
