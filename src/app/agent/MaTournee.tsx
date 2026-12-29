"use client";
// Ma tournée : la tournée validée par la mairie, ou une proposition que l'agent peut garder, modifier ou refaire.
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { appeler } from "@/client/api";
import { EditeurTournee, type Tournee } from "@/composants/EditeurTournee";
import type { IncidentVueAgent } from "@/client/useJumeau";

export function MaTournee({ tournee, incidents, service, onIncident, onChange }: { tournee: Tournee | null; incidents: IncidentVueAgent[]; service: string; onIncident: (id: string) => void; onChange: (t: Tournee) => void }) {
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function proposer() {
    setOccupe(true);
    setErreur(null);
    try {
      const r = await appeler<{ id: string }>("/api/tournees", { method: "POST", json: { equipe: "Mon équipe", heureDebut: new Date().toTimeString().slice(0, 5), dureeMin: 240, categories: service === "tous" ? null : [service] } });
      onChange(await appeler<Tournee>(`/api/tournees/${r.id}`));
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setOccupe(false);
    }
  }
  return (
    <div className="space-y-4 p-3">
      {tournee ? (
        <>
          <h1 className="text-xl">{tournee.statut === "validee" ? "Tournée du jour" : "Tournée proposée"}</h1>
          <EditeurTournee tournee={tournee} incidents={incidents} onChange={onChange} onIncident={onIncident} grand />
          <button className="bouton-discret w-full py-3" onClick={proposer} disabled={occupe}><Sparkles aria-hidden /> Refaire une proposition</button>
        </>
      ) : (
        <div className="space-y-3 rounded-[14px] bg-fond-2 p-4">
          <p className="text-lg">Aucune tournée validée pour l&apos;instant.</p>
          <button className="bouton-principal w-full py-4 text-lg" onClick={proposer} disabled={occupe}><Sparkles aria-hidden /> {occupe ? "Calcul…" : "Proposer ma tournée"}</button>
        </div>
      )}
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}
    </div>
  );
}
