"use client";
// Impact : pour l'instant, l'IA (mode, garde-fous, fiabilité mesurée). Le reste du lot 7 viendra ici.
import { useEffect, useState } from "react";
import { Bot, ShieldCheck } from "lucide-react";
import { appeler } from "@/client/api";

interface Mesure { total: number; confirmesParHabitant: number; justesApresAgents: number; nonReconnus: number; tauxHabitant: number | null; tauxFinal: number | null }
interface EtatIa {
  mode: { fournisseur: string; clePresente: boolean; modele: string | null; pret: boolean };
  signalementsTerrain: number;
  parFournisseur: Record<string, number>;
  sansEnvoiFauteDeFloutage: number;
  replisPanne: number;
  rejetes: number;
  police: number;
  fiabilite: { ia: Mesure; simulee: Mesure };
}

const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)} %`);
const noms: Record<string, string> = { simulation: "Simulation (sans IA)", gemini: "Gemini", mistral: "Mistral" };

export function PanneauImpact(props: Record<string, unknown>) {
  void props;
  const [e, setE] = useState<EtatIa | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    appeler<EtatIa>("/api/ia").then(setE).catch((x) => setErreur(x.message));
  }, []);
  return (
    <div className="space-y-5 p-4">
      <h1 className="text-xl">Impact</h1>
      <section aria-labelledby="t-ia" className="space-y-3">
        <h2 id="t-ia" className="flex items-center gap-2 text-lg"><Bot aria-hidden size={20} /> Analyse des photos</h2>
        {erreur && <p role="alert" className="text-danger">{erreur}</p>}
        {!e && !erreur && <p className="text-texte-2">Chargement…</p>}
        {e && (
          <>
            <div className="rounded-[12px] bg-fond-2 p-3">
              <p className="font-semibold">Mode : {noms[e.mode.fournisseur] ?? e.mode.fournisseur}{e.mode.modele ? ` (${e.mode.modele})` : ""}</p>
              {e.mode.fournisseur === "simulation" ? (
                <p className="text-sm text-texte-2">Aucune IA ne regarde les photos : les photos d&apos;exemple sont reconnues par leur identifiant, les autres par les mots du texte. Pour brancher Gemini ou Mistral : <code>IA_FOURNISSEUR</code>, la clé et le modèle dans <code>.env</code>.</p>
              ) : !e.mode.pret ? (
                <p className="text-sm text-[#7a3f06]">Clé ou nom de modèle manquant dans <code>.env</code> : les signalements sont gardés et classés en simulation, à vérifier.</p>
              ) : (
                <p className="text-sm text-texte-2">Clé présente côté serveur (jamais envoyée au navigateur).</p>
              )}
            </div>
            <div className="rounded-[12px] border border-bordure p-3 text-sm">
              <p className="mb-1 flex items-center gap-2 font-semibold"><ShieldCheck aria-hidden size={18} className="text-correct" /> Garde-fous</p>
              <ul className="list-disc space-y-0.5 pl-5">
                <li>Visages floutés sur le téléphone avant tout envoi ; plaques masquables au doigt (pas de détection automatique).</li>
                <li>Sans floutage confirmé, la photo ne part vers aucune IA externe ({e.sansEnvoiFauteDeFloutage} cas).</li>
                <li>Panne ou réponse non conforme : signalement gardé, à vérifier ({e.replisPanne} cas).</li>
                <li>Écartés : {e.rejetes} photo(s) hors sujet, {e.police} demande(s) relevant de la police.</li>
              </ul>
            </div>
            <div>
              <p className="font-semibold">Bien classés du premier coup <span className="etiquette ml-1 bg-[#e8f3ec] text-correct">mesuré</span></p>
              <p className="mb-2 text-xs text-texte-2">Sur les {e.signalementsTerrain} signalement(s) de terrain (les données de démonstration ne comptent pas).</p>
              <table className="w-full text-sm">
                <thead><tr className="border-b border-bordure text-left text-texte-2"><th className="py-1"></th><th>Vraie IA</th><th>Simulation</th></tr></thead>
                <tbody>
                  <tr className="border-b border-bordure"><td className="py-1">Signalements</td><td>{e.fiabilite.ia.total}</td><td>{e.fiabilite.simulee.total}</td></tr>
                  <tr className="border-b border-bordure"><td className="py-1">Type confirmé par l&apos;habitant</td><td className="font-semibold">{pct(e.fiabilite.ia.tauxHabitant)}</td><td>{pct(e.fiabilite.simulee.tauxHabitant)}</td></tr>
                  <tr className="border-b border-bordure"><td className="py-1">Type gardé après les agents</td><td className="font-semibold">{pct(e.fiabilite.ia.tauxFinal)}</td><td>{pct(e.fiabilite.simulee.tauxFinal)}</td></tr>
                  <tr><td className="py-1">Non reconnus</td><td>{e.fiabilite.ia.nonReconnus}</td><td>{e.fiabilite.simulee.nonReconnus}</td></tr>
                </tbody>
              </table>
              {e.fiabilite.ia.total === 0 && <p className="mt-2 text-xs text-texte-2">Pas encore de mesure de la vraie IA : elle se fera au test terrain, une fois une clé branchée.</p>}
            </div>
          </>
        )}
      </section>
      <p className="text-sm text-texte-2">Les autres indicateurs (délais, trajets évités, énergie) arrivent dans cette page.</p>
    </div>
  );
}
