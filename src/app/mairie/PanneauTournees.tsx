"use client";
// Tournées : choisir le jour et les agents, proposer une tournée à chacun, suivre tout ce qui est distribué.
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, MapPin, Route as IconeRoute, Users } from "lucide-react";
import { appeler } from "@/client/api";
import { EditeurTournee, type Tournee, type traceDe } from "@/composants/EditeurTournee";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { NomAgent } from "@/client/agent";
import { dateIso } from "@/domaine/emploi-du-temps";
import type { ReglagesTournees } from "@/serveur/reglages-tournees";
import { ReglagesDistribution } from "./ReglagesDistribution";
import { TableauTournees } from "./TableauTournees";

interface Bilan { nbTournees: number; distribues: number; nonDistribues: number; disponibles: string[]; indisponibles: { nom: string; raison: string }[] }

export function PanneauTournees({ incidents, onIncident, onTrace, onAgents }: { incidents: IncidentVueAgent[]; onIncident: (id: string) => void; onTrace: (t: (ReturnType<typeof traceDe> & { depot: Tournee["depot"] }) | null) => void; onAgents: () => void }) {
  const [liste, setListe] = useState<Tournee[]>([]);
  const [agents, setAgents] = useState<NomAgent[]>([]);
  const [exclus, setExclus] = useState<string[]>([]);
  const [reglages, setReglages] = useState<ReglagesTournees | null>(null);
  const [jour, setJour] = useState(() => dateIso(new Date()));
  const [kmMesures, setKmMesures] = useState<number | null>(null);
  const [bilan, setBilan] = useState<Bilan | null>(null);
  const [choisie, setChoisie] = useState<Tournee | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(() => appeler<Tournee[]>("/api/tournees").then(setListe).catch((e) => setErreur(e.message)), []);
  useEffect(() => {
    charger();
    appeler<NomAgent[]>("/api/agents?noms").then(setAgents).catch((e) => setErreur(e.message));
    appeler<ReglagesTournees>("/api/reglages-tournees").then(setReglages).catch((e) => setErreur(e.message));
    appeler<{ kmMesures: number }>("/api/trajets").then((x) => setKmMesures(x.kmMesures)).catch(() => undefined);
  }, [charger]);

  const choisis = agents.filter((a) => !exclus.includes(a.id));
  async function tenter(action: () => Promise<unknown>) {
    setOccupe(true);
    setErreur(null);
    try {
      await action();
      await charger();
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setOccupe(false);
    }
  }
  const distribuer = () => tenter(async () => setBilan(await appeler<Bilan>("/api/tournees/distribuer", { method: "POST", json: { jour, agentIds: exclus.length ? choisis.map((a) => a.id) : null } })));
  const toutValider = (aValider: Tournee[]) => tenter(async () => {
    for (const t of aValider) await appeler(`/api/tournees/${t.id}`, { method: "PATCH", json: { action: "valider", raison: null } });
  });

  if (choisie)
    return (
      <div className="space-y-3 p-4 pb-0">
        <button className="bouton-discret -ml-2 px-2" onClick={() => { setChoisie(null); onTrace(null); charger(); }}><ChevronLeft aria-hidden size={18} /> Toutes les tournées</button>
        <h1 className="text-2xl">{choisie.statut === "proposee" ? "À valider" : "Tournée"}</h1>
        <EditeurTournee tournee={choisie} incidents={incidents} onChange={(t) => { setChoisie(t); charger(); }} onIncident={onIncident} onTrace={(t) => onTrace(t && { ...t, depot: choisie.depot })} />
      </div>
    );

  return (
    <div className="space-y-6 p-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl">Tournées</h1>
        <button className="bouton-secondaire px-4 py-2.5" onClick={onAgents}><Users aria-hidden size={18} /> Agents et horaires</button>
      </div>
      <section aria-label="Distribuer" className="space-y-4">
        {reglages && (
          <p className="flex items-start gap-2"><MapPin aria-hidden size={20} className="mt-0.5 shrink-0" /><span>Départ : <strong>{reglages.depot.nom}</strong>{reglages.depot.provisoire && ", adresse à définir (centre-ville en attendant)"}</span></p>
        )}
        <label className="block font-semibold">Jour<input type="date" className="champ mt-1 font-normal" value={jour} min={dateIso(new Date())} onChange={(e) => { setJour(e.target.value); setBilan(null); }} /></label>
        <fieldset>
          <legend className="font-semibold">Pour qui ?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            <Choix actif={exclus.length === 0} onClick={() => setExclus(exclus.length ? [] : agents.map((a) => a.id))}>Tous</Choix>
            {agents.map((a) => <Choix key={a.id} actif={!exclus.includes(a.id)} onClick={() => setExclus((l) => (l.includes(a.id) ? l.filter((x) => x !== a.id) : [...l, a.id]))}>{a.nom}</Choix>)}
          </div>
        </fieldset>
        <button className="bouton-principal w-full py-4 text-lg" onClick={distribuer} disabled={occupe || !choisis.length || !jour}><IconeRoute aria-hidden /> {occupe ? "Calcul…" : "Proposer les tournées"}</button>
        {bilan && (
          <div role="status" className="space-y-1 rounded-[18px] bg-fond-2 p-4">
            <p className="font-semibold">{bilan.nbTournees} tournée{bilan.nbTournees > 1 ? "s" : ""} proposée{bilan.nbTournees > 1 ? "s" : ""}, {bilan.distribues} arrêt{bilan.distribues > 1 ? "s" : ""}.</p>
            {bilan.nonDistribues > 0 && <p>{bilan.nonDistribues} incident{bilan.nonDistribues > 1 ? "s" : ""} sans agent disponible.</p>}
            {bilan.disponibles.length > 0 && <p>Disponibles : {bilan.disponibles.join(", ")}.</p>}
            {bilan.indisponibles.map((x) => <p key={x.nom}>{x.nom} : {x.raison}.</p>)}
          </div>
        )}
        {reglages && <ReglagesDistribution reglages={reglages} onChange={setReglages} />}
        <p className="etiquette bg-fond-2">Trajets optimisés par calcul{kmMesures !== null && (kmMesures > 0 ? ` · vitesses apprises sur ${kmMesures} km` : " · vitesses supposées, pas encore mesurées")}</p>
      </section>
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}
      <TableauTournees tournees={liste.filter((t) => t.statut !== "refusee")} incidents={incidents} occupe={occupe} onChoisir={setChoisie} onToutValider={toutValider} />
    </div>
  );
}

function Choix({ actif, onClick, children }: { actif: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={actif} onClick={onClick} className={`appui min-h-11 rounded-full px-4 font-semibold ${actif ? "bg-marine text-white" : "bg-fond-2"}`}>{children}</button>;
}
