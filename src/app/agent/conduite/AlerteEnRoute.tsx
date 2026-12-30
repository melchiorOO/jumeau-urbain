"use client";
// Pop-up façon Waze : un incident signalé sur la route, « Toujours là ? » en une touche, puis il s'efface seul.
import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { couleurGravite } from "@/client/couleurs";
import { icones } from "@/composants/icones-categories";
import { jourDit } from "@/client/dates";
import { distanceDite } from "@/domaine/navigation";
import { lancerEclat } from "@/client/eclat";

export const DUREE_ALERTE_MS = 10_000;

export function AlerteEnRoute({ incident, distanceM, onRepondre, onIgnorer }: { incident: IncidentVueAgent; distanceM: number; onRepondre: (r: "oui" | "non") => void; onIgnorer: () => void }) {
  const [restant, setRestant] = useState(1);
  useEffect(() => {
    const debut = Date.now();
    const t = setInterval(() => {
      const r = 1 - (Date.now() - debut) / DUREE_ALERTE_MS;
      if (r <= 0) {
        clearInterval(t);
        onIgnorer();
      } else setRestant(r);
    }, 100);
    return () => clearInterval(t);
  }, [onIgnorer]);
  const Icone = icones[incident.categorie] ?? icones.autre;
  return (
    <section role="dialog" aria-labelledby="t-alerte-route" className="apparait overflow-hidden rounded-[28px] bg-white shadow-forte">
      <div className="flex items-center gap-3 p-4 pb-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white" style={{ background: couleurGravite(incident.gravite) }}>
          <Icone aria-hidden size={28} strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="chiffres text-sm text-texte-2">{distanceM > 15 ? `Dans ${distanceDite(distanceM)}` : "Ici"} · signalé {jourDit(incident.creeLe)}</p>
          <h2 id="t-alerte-route" className="truncate text-xl leading-tight">{incident.titre ?? incident.description}</h2>
          <p className="text-lg font-semibold">Toujours là ?</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 px-4 pb-4">
        <button className="bouton min-h-16 bg-marine text-lg text-white" onClick={(e) => { lancerEclat(e); onRepondre("oui"); }}><Check aria-hidden size={24} /> Toujours là</button>
        <button className="bouton min-h-16 bg-marine-pale text-lg text-marine" onClick={(e) => { lancerEclat(e, ["#1f9d55", "#8e8e93"]); onRepondre("non"); }}><X aria-hidden size={24} /> Plus là</button>
      </div>
      {/* Le temps qui reste avant que la question s'efface seule. */}
      <div aria-hidden className="h-1.5 bg-fond-2">
        <div className="h-full origin-left bg-corail" style={{ transform: `scaleX(${restant})` }} />
      </div>
    </section>
  );
}
