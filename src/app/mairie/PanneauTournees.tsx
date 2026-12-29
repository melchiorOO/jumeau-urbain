"use client";
// Tournées : proposer celle du jour, la prévisualiser (le reste de la carte s'efface), la valider.
import { useCallback, useEffect, useState } from "react";
import { Sparkles, ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { appeler } from "@/client/api";
import { EditeurTournee, km, duree, type Tournee, type traceDe } from "@/composants/EditeurTournee";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { categories } from "@/domaine/categories";

const statuts: Record<string, [string, string]> = {
  proposee: ["à valider", "bg-corail-pale text-[#a5391b]"],
  validee: ["validée", "bg-[#e6f6ec] text-correct"],
  refusee: ["refusée", "bg-fond-2 text-texte-2"],
};

export function PanneauTournees({ incidents, onIncident, onTrace }: { incidents: IncidentVueAgent[]; onIncident: (id: string) => void; onTrace: (t: ReturnType<typeof traceDe> | null) => void }) {
  const [liste, setListe] = useState<Tournee[]>([]);
  const [choisie, setChoisie] = useState<Tournee | null>(null);
  const [equipe, setEquipe] = useState("Équipe 1");
  const [heure, setHeure] = useState("08:00");
  const [dureeH, setDureeH] = useState(2.5);
  const [service, setService] = useState<string>("tous");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const charger = useCallback(() => appeler<Tournee[]>("/api/tournees").then(setListe).catch((e) => setErreur(e.message)), []);
  useEffect(() => {
    charger();
  }, [charger]);

  async function creer(e?: React.FormEvent) {
    e?.preventDefault();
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
      <div className="space-y-3 p-4 pb-0">
        <button className="bouton-discret -ml-2 px-2" onClick={() => { setChoisie(null); onTrace(null); charger(); }}><ChevronLeft aria-hidden size={18} /> Toutes les tournées</button>
        <h1 className="text-2xl">{choisie.statut === "proposee" ? "Aperçu avant validation" : "Tournée"}</h1>
        <EditeurTournee tournee={choisie} incidents={incidents} onChange={(t) => { setChoisie(t); charger(); }} onIncident={onIncident} onTrace={onTrace} />
      </div>
    );

  return (
    <div className="space-y-5 p-4">
      <h1 className="text-2xl">Tournées</h1>
      <form onSubmit={creer} className="space-y-3">
        <button className="bouton-principal w-full py-4 text-lg" disabled={occupe}>
          <Sparkles aria-hidden /> {occupe ? "Calcul de la tournée…" : "Proposer la tournée du jour"}
        </button>
        <p className="text-center text-sm text-texte-2">{dureeH.toString().replace(".", ",")} h au plus, 6 arrêts au plus : les urgences d&apos;abord, puis ce qui est sur le chemin.</p>
        <details className="rounded-[16px] bg-fond-2 p-3">
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><SlidersHorizontal aria-hidden size={16} /> Réglages</summary>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <label>Équipe<input className="champ mt-1 bg-white py-2" value={equipe} onChange={(e) => setEquipe(e.target.value)} maxLength={40} /></label>
            <label>Service<select className="champ mt-1 bg-white py-2" value={service} onChange={(e) => setService(e.target.value)}><option value="tous">Tous</option>{categories.map((c) => <option key={c.code} value={c.code}>{c.court}</option>)}</select></label>
            <label>Début<input type="time" className="champ mt-1 bg-white py-2" value={heure} onChange={(e) => setHeure(e.target.value)} /></label>
            <label>Durée (h)<input type="number" min={1} max={8} step={0.5} className="champ mt-1 bg-white py-2" value={dureeH} onChange={(e) => setDureeH(Number(e.target.value))} /></label>
          </div>
        </details>
      </form>
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}
      <section aria-labelledby="t-liste-tournees">
        <h2 id="t-liste-tournees" className="mb-2 text-base">Récentes</h2>
        {liste.length === 0 ? (
          <p className="text-sm text-texte-2">Aucune tournée pour l&apos;instant.</p>
        ) : (
          <ul className="space-y-2">
            {liste.map((t) => {
              const [libelle, classe] = statuts[t.statut] ?? [t.statut, "bg-fond-2"];
              return (
                <li key={t.id}>
                  <button className="carte group flex w-full items-center gap-3 p-3 text-left transition-shadow hover:shadow-moyenne" onClick={() => setChoisie(t)}>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2"><span className="font-semibold">{t.equipe}</span><span className={`etiquette ${classe}`}>{libelle}</span></span>
                      <span className="chiffres block text-sm text-texte-2">{t.actuelle.arrets.length} arrêts · {km(t.actuelle.distanceTotaleM)} · {duree(t.actuelle.dureeTotaleMin)} · {new Date(t.creeLe).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</span>
                    </span>
                    <ChevronRight aria-hidden size={18} className="text-texte-2 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
