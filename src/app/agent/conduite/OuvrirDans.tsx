"use client";
// Ouvrir l'arrêt suivant dans l'application GPS préférée de l'agent (Google Maps, Waze ou Plans), trafic compris.
import { useState } from "react";
import { Check, ChevronDown, ExternalLink } from "lucide-react";
import { lireApplicationGps, noterApplicationGps } from "@/client/agent";
import { applicationsGps, lienGps, type ApplicationGps } from "@/domaine/navigation";
import type { Position } from "@/domaine/geo";

const surApple = () => /iPhone|iPad|Macintosh/.test(navigator.userAgent);
const forme = "appui flex min-h-11 items-center bg-white text-sm font-semibold text-marine";

export function OuvrirDans({ position, agentId }: { position: Position; agentId: string | null }) {
  const [choisie, setChoisie] = useState<ApplicationGps | null>(() => lireApplicationGps(agentId));
  const [ouvert, setOuvert] = useState(false);
  // Plans n'existe que sur les appareils Apple.
  const possibles = applicationsGps.filter((a) => a.id !== "plans" || surApple());
  const app = possibles.find((a) => a.id === choisie);
  const lien = { target: "_blank", rel: "noopener noreferrer" };

  return (
    // Toucher ce bouton ne doit pas décrocher la carte du véhicule.
    <div className="pointer-events-auto relative shrink-0" onPointerDown={(e) => e.stopPropagation()}>
      <div className="flex overflow-hidden rounded-full shadow-moyenne">
        {app && <a {...lien} href={lienGps(app.id, position)} className={`${forme} gap-1.5 pr-1 pl-4`}><ExternalLink aria-hidden size={15} /> {app.nom}</a>}
        <button className={`${forme} gap-1.5 ${app ? "w-11 justify-center" : "px-4"}`} onClick={() => setOuvert(!ouvert)} aria-expanded={ouvert} aria-label={app ? "Changer d'application GPS" : undefined}>
          {!app && "Ouvrir dans"} <ChevronDown aria-hidden size={16} />
        </button>
      </div>
      {ouvert && (
        <ul className="absolute top-full right-0 mt-2 w-48 overflow-hidden rounded-[18px] bg-white shadow-forte">
          {possibles.map((a) => (
            <li key={a.id}>
              <a {...lien} href={lienGps(a.id, position)} className={`${forme} min-h-12 justify-between px-4`} onClick={() => { noterApplicationGps(agentId, a.id); setChoisie(a.id); setOuvert(false); }}>
                {a.nom} {a.id === choisie && <Check aria-hidden size={16} />}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
