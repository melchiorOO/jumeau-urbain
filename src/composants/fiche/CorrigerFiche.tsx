"use client";
// Corriger la fiche : dire ce qu'on voit (écrit ou voix), ou régler soi-même le type et la gravité.
import { useState } from "react";
import { Mic, Sparkles, Square } from "lucide-react";
import { toast } from "sonner";
import { appeler } from "@/client/api";
import { useDictee } from "@/client/dictee";
import { categories, libellesGravite } from "@/domaine/categories";
import type { IncidentVueAgent } from "@/client/useJumeau";

interface Resultat { description: string; type: string; gravite: number }

export function CorrigerFiche({ incident, occupe, onCorriger, onDecrit }: { incident: IncidentVueAgent; occupe: boolean; onCorriger: (champs: { categorie?: string; gravite?: number }) => void; onDecrit: () => void }) {
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const dictee = useDictee(setTexte);

  async function analyser(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    try {
      setResultat(await appeler<Resultat>(`/api/incidents/${incident.id}/decrire`, { method: "POST", json: { texte } }));
      setTexte("");
      onDecrit();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <section aria-label="Corriger la fiche" className="space-y-4 rounded-[18px] bg-fond-2 p-4">
      <form onSubmit={analyser} className="space-y-2">
        <label className="block">
          <span className="font-semibold">Quel est le vrai problème ?</span>
          <textarea className="champ mt-1 min-h-24 bg-white text-lg" value={texte} maxLength={500} placeholder="ex. : la bouche d'égout est bancale" onChange={(e) => setTexte(e.target.value)} />
        </label>
        <div className="flex gap-2">
          {dictee.disponible && (
            <button type="button" className={`bouton min-h-14 shrink-0 px-5 ${dictee.ecoute ? "bg-danger text-white" : "bg-white text-marine"}`} onClick={dictee.basculer} aria-pressed={dictee.ecoute}>
              {dictee.ecoute ? <><Square aria-hidden size={18} /> Arrêter</> : <><Mic aria-hidden size={20} /> Dicter</>}
            </button>
          )}
          <button className="bouton-principal min-h-14 flex-1" disabled={envoi || texte.trim().length < 3}><Sparkles aria-hidden size={20} /> {envoi ? "Analyse…" : "Corriger la fiche"}</button>
        </div>
        {!dictee.disponible && <p className="text-sm">Pour dicter, touchez le micro de votre clavier.</p>}
        {dictee.erreur && <p role="alert" className="text-danger">{dictee.erreur}</p>}
        {resultat && <p role="status" className="rounded-[12px] bg-white p-3">Fiche corrigée : <strong>{resultat.description}</strong>, {resultat.type.toLowerCase()}, gravité {resultat.gravite}.</p>}
        <p className="etiquette bg-white">Analyse simulée, sans IA</p>
      </form>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <label>
          <span className="font-semibold">Type</span>
          <select className="champ mt-1 bg-white" value={incident.categorie} onChange={(e) => onCorriger({ categorie: e.target.value })} disabled={occupe}>
            {incident.categorie === "a_classer" && <option value="a_classer">À classer</option>}
            {categories.map((c) => <option key={c.code} value={c.code}>{c.court}</option>)}
          </select>
        </label>
        <label>
          <span className="font-semibold">Gravité</span>
          <select className="champ mt-1 bg-white" value={incident.gravite} onChange={(e) => onCorriger({ gravite: Number(e.target.value) })} disabled={occupe}>
            {[1, 2, 3, 4, 5].map((g) => <option key={g} value={g}>{g} : {libellesGravite[g]}</option>)}
          </select>
        </label>
      </div>
    </section>
  );
}
