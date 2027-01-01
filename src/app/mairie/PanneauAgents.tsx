"use client";
// Agents : un arbre (la mairie, une branche par agent). Un clic ouvre la branche : missions récurrentes,
// semaine à venir, et saisie de l'emploi du temps.
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { appeler } from "@/client/api";
import type { AgentAvecActivites } from "@/domaine/emploi-du-temps";
import { FicheAgent } from "./FicheAgent";

export function PanneauAgents({ onRetour }: { onRetour: () => void }) {
  const [agents, setAgents] = useState<AgentAvecActivites[] | null>(null);
  const [choisi, setChoisi] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const charger = useCallback(() => appeler<AgentAvecActivites[]>("/api/agents").then(setAgents).catch((e) => setErreur(e.message)), []);
  useEffect(() => {
    charger();
  }, [charger]);
  const agent = agents?.find((a) => a.id === choisi);

  return (
    <div className="mx-auto w-full max-w-[1200px] p-4 lg:p-8 lg:pb-28">
      <button className="bouton-discret -ml-2 px-2" onClick={onRetour}><ChevronLeft aria-hidden size={18} /> Tournées</button>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl">Agents</h1>
        {agents?.some((a) => a.origine === "synthetique") && <span className="etiquette bg-corail-pale text-marine">Agents fictifs (démo)</span>}
      </div>
      {erreur && <p role="alert" className="mt-4 text-danger">{erreur}</p>}
      {!agents && !erreur && <p className="mt-4">Chargement…</p>}
      {agents && (
        <div className="arbre mt-6">
          <p className="arbre-racine">Mairie</p>
          <ul className="arbre-branches" style={{ "--n": agents.length } as React.CSSProperties}>
            {agents.map((a) => (
              <li key={a.id}>
                <button className={`appui arbre-noeud ${a.id === choisi ? "bg-marine text-white" : "bg-fond-2 hover:bg-marine-pale"}`} onClick={() => setChoisi(a.id === choisi ? null : a.id)} aria-expanded={a.id === choisi} aria-controls="branche-agent">
                  <span className="block text-lg font-bold">{a.nom}</span>
                  <span className="block">{a.metier}</span>
                </button>
                {/* Sur téléphone, la branche s'ouvre sous son agent ; sur grand écran, sous l'arbre. */}
                {a.id === choisi && <div className="mt-3 lg:hidden"><FicheAgent key={a.id} agent={a} onChange={charger} /></div>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div id="branche-agent" className="hidden lg:block">{agent && <div className="monte mt-6" key={agent.id}><FicheAgent agent={agent} onChange={charger} /></div>}</div>
    </div>
  );
}
