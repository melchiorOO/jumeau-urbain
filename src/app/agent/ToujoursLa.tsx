"use client";
// Question au passage : le nom de l'incident et deux boutons. Jamais au volant, une fois par 24 h.
// Après la réponse, la carte disparaît sans message (retours V2).
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { envoyerOuGarder } from "@/client/file-attente";
import { distanceM } from "@/domaine/geo";
import { peutDemander } from "@/domaine/passages";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { EtatPosition } from "@/client/usePosition";
import { lireDemandes, noterDemande } from "@/client/questions-passage";
import { CarteQuestion } from "./CarteQuestion";

export function ToujoursLa({ incidents, etat, session, onPause, onChange }: { incidents: IncidentVueAgent[]; etat: EtatPosition | null; session: string; onPause: (p: boolean) => void; onChange: () => void }) {
  const [demandes, setDemandes] = useState<Record<string, string>>(lireDemandes);

  const candidat = useMemo(() => {
    if (!etat) return null;
    const maintenant = new Date();
    return (
      incidents
        .filter((i) => i.statut !== "resolu" && i.statut !== "rejete" && i.gravite < 5)
        .map((i) => ({ i, d: distanceM(etat.position, i.position) }))
        .filter(({ d, i }) => peutDemander({ distanceM: d, vitesseKmh: etat.vitesseKmh, derniereQuestion: demandes[i.id] ?? null, maintenant }).ok)
        .sort((a, b) => a.d - b.d)[0]?.i ?? null
    );
  }, [incidents, etat, demandes]);

  // Le trajet simulé s'arrête le temps de répondre.
  useEffect(() => {
    onPause(!!candidat);
  }, [candidat, onPause]);

  async function repondre(i: IncidentVueAgent, reponse: "oui" | "non") {
    if (!etat) return;
    setDemandes((d) => noterDemande(d, i.id));
    try {
      await envoyerOuGarder("/api/passages", "POST", { incidentId: i.id, reponse, position: etat.position, vitesseKmh: etat.vitesseKmh, sessionAgent: session }, `${i.description} : ${reponse === "oui" ? "toujours là" : "plus là"}`);
      onChange();
    } catch (e) {
      toast.error((e as Error).message); // une erreur se dit, une réussite non
    }
  }

  if (!candidat) return null;
  return (
    <div className="fixed inset-x-3 bottom-[7.5rem] z-30 mx-auto max-w-[480px]">
      <CarteQuestion key={candidat.id} incident={candidat} onRepondre={(r) => repondre(candidat, r)} onIgnorer={() => setDemandes((d) => noterDemande(d, candidat.id))} />
    </div>
  );
}
