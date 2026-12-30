"use client";
// Avant le départ : ce qu'il y a à faire, une ligne par mission. Ni matériel, ni distance, ni durée.
import { Camera, Car, ChevronLeft, Navigation } from "lucide-react";
import { missionDe } from "@/domaine/types-incident";
import type { IncidentVueAgent } from "@/client/useJumeau";

export function BriefMission({ missions, onPartir, onRetour }: { missions: IncidentVueAgent[]; onPartir: (source: "gps" | "simulation") => void; onRetour: () => void }) {
  return (
    <section aria-labelledby="t-brief" className="space-y-5">
      <button className="bouton-discret -ml-2 px-2" onClick={onRetour}><ChevronLeft aria-hidden size={18} /> Ma tournée</button>
      <h1 id="t-brief" className="text-2xl">Vos missions</h1>
      <ol className="space-y-4">
        {missions.map((i, k) => (
          <li key={i.id} className="flex items-start gap-3 text-xl leading-snug font-semibold">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-marine text-base text-white">{k + 1}</span>
            {missionDe(i)}
          </li>
        ))}
      </ol>
      <p className="flex items-center gap-3 rounded-[18px] bg-corail-pale p-4 text-lg font-semibold"><Camera aria-hidden size={24} className="shrink-0" /> Prendre une photo à chaque fois.</p>
      <div className="space-y-2">
        <button className="bouton-principal min-h-14 w-full text-lg" onClick={() => onPartir("gps")}><Navigation aria-hidden size={20} /> Partir</button>
        <button className="bouton-secondaire min-h-12 w-full" onClick={() => onPartir("simulation")}><Car aria-hidden size={20} /> Simuler la conduite</button>
      </div>
    </section>
  );
}
