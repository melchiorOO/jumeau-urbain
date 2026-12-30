"use client";
// « Nid-de-poule » en grand, puis « Toujours là » ou « Plus là ». Sert à pied et en navigation.
// En navigation, `dureeMs` la fait disparaître seule : l'agent n'a pas à la fermer en roulant.
import { useEffect, useRef } from "react";
import { Check, X } from "lucide-react";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { couleurGravite } from "@/client/couleurs";
import { icones } from "@/composants/icones-categories";
import { lancerEclat } from "@/client/eclat";

export function CarteQuestion({ incident, dureeMs, onRepondre, onIgnorer }: { incident: IncidentVueAgent; dureeMs?: number; onRepondre: (r: "oui" | "non") => void; onIgnorer: () => void }) {
  const ignorer = useRef(onIgnorer);
  useEffect(() => {
    ignorer.current = onIgnorer;
  });
  useEffect(() => {
    if (!dureeMs) return;
    const t = setTimeout(() => ignorer.current(), dureeMs);
    return () => clearTimeout(t);
  }, [dureeMs]);
  const Icone = icones[incident.categorie] ?? icones.autre;
  return (
    <section role="dialog" aria-labelledby="t-question" className="apparait overflow-hidden rounded-[28px] bg-white shadow-forte">
      <div className="flex items-center gap-3 p-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white" style={{ background: couleurGravite(incident.gravite) }}><Icone aria-hidden size={28} strokeWidth={2.2} /></span>
        <h2 id="t-question" className="min-w-0 flex-1 text-3xl leading-tight">{incident.titre ?? incident.description}</h2>
        <button className="appui flex h-11 w-11 shrink-0 items-center justify-center self-start rounded-full bg-fond-2" onClick={onIgnorer} aria-label="Ne pas répondre"><X aria-hidden size={18} /></button>
      </div>
      <div className="grid grid-cols-2 gap-2 px-4 pb-4">
        <button className="bouton min-h-16 bg-marine px-3 text-lg text-white" onClick={(e) => { lancerEclat(e); onRepondre("oui"); }}><Check aria-hidden size={24} /> Toujours là</button>
        <button className="bouton min-h-16 bg-marine-pale px-3 text-lg text-marine" onClick={() => onRepondre("non")}><X aria-hidden size={24} /> Plus là</button>
      </div>
      {dureeMs && <div aria-hidden className="h-1.5 bg-fond-2"><div className="compte-a-rebours h-full origin-left bg-marine" style={{ animationDuration: `${dureeMs}ms` }} /></div>}
    </section>
  );
}
