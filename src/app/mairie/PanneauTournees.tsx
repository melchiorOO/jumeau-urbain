"use client";
// Tournées : créer avec des réglages, comparer, attribuer à une équipe.
import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { appeler } from "@/client/api";
import { EditeurTournee, km, duree, type Tournee, type traceDe } from "@/composants/EditeurTournee";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { categories } from "@/domaine/categories";

export function PanneauTournees({ incidents, onIncident, onTrace }: { incidents: IncidentVueAgent[]; onIncident: (id: string) => void; onTrace: (t: ReturnType<typeof traceDe> | null) => void }) {
  const [liste, setListe] = useState<Tournee[]>([]);
  const [choisie, setChoisie] = useState<Tournee | null>(null);
  const [equipe, setEquipe] = useState("Équipe 1");
  const [heure, setHeure] = useState("08:00");
  const [dureeH, setDureeH] = useState(4);
  const [service, setService] = useState<string>("tous");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const charger = useCallback(() => appeler<Tournee[]>("/api/tournees").then(setListe).catch((e) => setErreur(e.message)), []);
  useEffect(() => {
    charger();
  }, [charger]);

  async function creer(e: React.FormEvent) {
    e.preventDefault();
    setOccupe(true);
    setErreur(null);
    try {
      const r = await appeler<{ id: string }>("/api/tournees", { method: "POST", json: { equipe, heureDebut: heure, dureeMin: Math.round(dureeH * 60), categories: service === "tous" ? null : [service] } });
      setChoisie(await appeler<Tournee>(`/api/tournees/${r.id}`));
      charger();
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setOccupe(false);
    }
  }

  if (choisie)
    return (
      <div className="space-y-3 p-4">
        <button className="bouton-discret" onClick={() => { setChoisie(null); onTrace(null); charger(); }}>← Toutes les tournées</button>
        <h1 className="text-xl">{choisie.equipe}</h1>
        <EditeurTournee tournee={choisie} incidents={incidents} onChange={(t) => { setChoisie(t); charger(); }} onIncident={onIncident} onTrace={onTrace} />
      </div>
    );

  return (
    <div className="space-y-5 p-4">
      <h1 className="text-xl">Tournées</h1>
      <form onSubmit={creer} className="carte space-y-3 p-3">
        <p className="font-semibold">Nouvelle tournée</p>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <label>Équipe<input className="champ mt-1 py-2" value={equipe} onChange={(e) => setEquipe(e.target.value)} maxLength={40} /></label>
          <label>Service<select className="champ mt-1 py-2" value={service} onChange={(e) => setService(e.target.value)}><option value="tous">Tous</option>{categories.map((c) => <option key={c.code} value={c.code}>{c.court}</option>)}</select></label>
          <label>Début<input type="time" className="champ mt-1 py-2" value={heure} onChange={(e) => setHeure(e.target.value)} /></label>
          <label>Durée (h)<input type="number" min={1} max={12} step={0.5} className="champ mt-1 py-2" value={dureeH} onChange={(e) => setDureeH(Number(e.target.value))} /></label>
        </div>
        <button className="bouton-principal w-full" disabled={occupe}><Plus aria-hidden /> {occupe ? "Calcul…" : "Proposer"}</button>
      </form>
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}
      <section aria-labelledby="t-comp">
        <h2 id="t-comp" className="mb-2 text-base">Comparer</h2>
        {liste.length === 0 ? (
          <p className="text-sm text-texte-2">Aucune tournée pour l&apos;instant.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-bordure text-left text-texte-2"><th className="py-1">Équipe</th><th>Arrêts</th><th>Distance</th><th>Durée</th><th>Statut</th></tr></thead>
              <tbody>
                {liste.map((t) => (
                  <tr key={t.id} className="cursor-pointer border-b border-bordure hover:bg-marine-pale" onClick={() => setChoisie(t)}>
                    <td className="py-1.5 font-semibold">{t.equipe}<span className="block text-xs font-normal text-texte-2">{new Date(t.creeLe).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</span></td>
                    <td>{t.actuelle.arrets.length}</td>
                    <td>{km(t.actuelle.distanceTotaleM)}</td>
                    <td>{duree(t.actuelle.dureeTotaleMin)}</td>
                    <td>{({ proposee: "proposée", validee: "validée", refusee: "refusée" } as Record<string, string>)[t.statut] ?? t.statut}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
