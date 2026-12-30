"use client";
// Ma tournée : une proposition à garder ou à modifier, puis le brief, puis les tâches à valider.
import { useState } from "react";
import { Navigation, Route as IconeRoute } from "lucide-react";
import { appeler } from "@/client/api";
import { EditeurTournee, type Tournee } from "@/composants/EditeurTournee";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { BoutonRafraichir } from "@/composants/mouvement/BoutonRafraichir";
import { estOuvert } from "@/domaine/statuts";
import { BriefMission } from "./BriefMission";
import { TachesTournee } from "./TachesTournee";

interface Props {
  tournee: Tournee | null;
  incidents: IncidentVueAgent[];
  agentId: string | null;
  surPlace: ReadonlySet<string>;
  onSurPlace: (id: string) => void;
  onIncident: (id: string) => void;
  onChange: (t: Tournee | null) => void;
  onDemarrer: (source: "gps" | "simulation") => void;
}

export function MaTournee({ tournee, incidents, agentId, surPlace, onSurPlace, onIncident, onChange, onDemarrer }: Props) {
  const [occupe, setOccupe] = useState(false);
  const [brief, setBrief] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function proposer() {
    setOccupe(true);
    setErreur(null);
    try {
      const r = await appeler<{ id: string }>("/api/tournees", { method: "POST", json: { equipe: "Mon équipe", agentId, heureDebut: new Date().toTimeString().slice(0, 5) } });
      onChange(await appeler<Tournee>(`/api/tournees/${r.id}`));
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setOccupe(false);
    }
  }

  const alerte = erreur && <p role="alert" className="text-danger">{erreur}</p>;
  if (!tournee || tournee.statut === "refusee")
    return (
      <div className="space-y-4">
        <h1 className="text-2xl">Aucune tournée pour l&apos;instant</h1>
        <button className="bouton-principal w-full py-4 text-lg" onClick={proposer} disabled={occupe}><IconeRoute aria-hidden /> {occupe ? "Calcul…" : "Proposer ma tournée"}</button>
        {alerte}
      </div>
    );

  if (tournee.statut === "proposee")
    return (
      <div className="space-y-4">
        <h1 className="text-2xl">Tournée proposée</h1>
        <EditeurTournee tournee={tournee} incidents={incidents} onChange={onChange} grand />
        <BoutonRafraichir libelle="Refaire une proposition" occupe={occupe} onClick={proposer} />
        {alerte}
      </div>
    );

  const parId = new Map(incidents.map((i) => [i.id, i]));
  const arrets = tournee.actuelle.arrets.map((a) => parId.get(a.incidentId)).filter((i): i is IncidentVueAgent => !!i);
  const restants = arrets.filter((i) => estOuvert(i.statut));
  if (brief) return <BriefMission missions={restants} onPartir={onDemarrer} onRetour={() => setBrief(false)} />;
  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl">Ma tournée</h1>
        <p className="chiffres text-lg font-semibold">{arrets.length} arrêt{arrets.length > 1 ? "s" : ""}</p>
      </div>
      {restants.length > 0 && tournee.actuelle.trace.length > 1 && (
        <button className="bouton-principal min-h-14 w-full text-lg" onClick={() => setBrief(true)}><Navigation aria-hidden size={20} /> Démarrer</button>
      )}
      <TachesTournee tournee={tournee} arrets={arrets} surPlace={surPlace} onSurPlace={onSurPlace} onIncident={onIncident} onChange={() => onChange(tournee)} onTerminee={() => onChange(null)} />
      {alerte}
    </div>
  );
}
