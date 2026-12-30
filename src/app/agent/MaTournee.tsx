"use client";
// Ma tournée : la tournée validée par la mairie, ou une proposition que l'agent peut garder, modifier ou refaire.
import { useState } from "react";
import { Route as IconeRoute, Navigation, Car } from "lucide-react";
import { appeler } from "@/client/api";
import { EditeurTournee, type Tournee } from "@/composants/EditeurTournee";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { BoutonRafraichir } from "@/composants/mouvement/BoutonRafraichir";

export function MaTournee({ tournee, incidents, service, onIncident, onChange, onDemarrer }: { tournee: Tournee | null; incidents: IncidentVueAgent[]; service: string; onIncident: (id: string) => void; onChange: (t: Tournee) => void; onDemarrer: (source: "gps" | "simulation") => void }) {
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function proposer() {
    setOccupe(true);
    setErreur(null);
    try {
      const r = await appeler<{ id: string }>("/api/tournees", { method: "POST", json: { equipe: "Mon équipe", heureDebut: new Date().toTimeString().slice(0, 5), categories: service === "tous" ? null : [service] } });
      onChange(await appeler<Tournee>(`/api/tournees/${r.id}`));
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setOccupe(false);
    }
  }
  return (
    <div className="space-y-4">
      {tournee ? (
        <>
          <h1 className="text-xl">{tournee.statut === "validee" ? "Tournée du jour" : "Tournée proposée"}</h1>
          {tournee.statut === "validee" && tournee.actuelle.trace.length > 1 && (
            <div className="space-y-2">
              <button className="bouton-principal min-h-14 w-full text-lg" onClick={() => onDemarrer("gps")}><Navigation aria-hidden size={20} /> Démarrer</button>
              <button className="bouton-secondaire min-h-12 w-full" onClick={() => onDemarrer("simulation")}><Car aria-hidden size={20} /> Simuler la conduite</button>
            </div>
          )}
          <EditeurTournee tournee={tournee} incidents={incidents} onChange={onChange} onIncident={onIncident} grand />
          <BoutonRafraichir libelle="Refaire une proposition" occupe={occupe} onClick={proposer} />
        </>
      ) : (
        <div className="space-y-3 rounded-[12px] bg-fond-2 p-4">
          <p className="text-lg">Aucune tournée validée pour l&apos;instant.</p>
          <button className="bouton-principal w-full py-4 text-lg" onClick={proposer} disabled={occupe}><IconeRoute aria-hidden /> {occupe ? "Calcul…" : "Proposer ma tournée"}</button>
        </div>
      )}
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}
    </div>
  );
}
