"use client";
// À refaire : les rues réparées sans cesse, le coût des deux options, et la décision de la mairie.
import { useCallback, useEffect, useState } from "react";
import { Check, Repeat2, TrendingUp, Wrench } from "lucide-react";
import { appeler } from "@/client/api";
import { jourDit } from "@/client/dates";
import type { comparerCouts } from "@/domaine/tendances";

interface Refection { id: string; incidentId: string; titre: string; raison: string; dates: string[]; comparaison: ReturnType<typeof comparerCouts> }
interface Aggravation { id: string; incidentId: string; titre: string; raison: string; action: string }
interface Couts { rebouchageEuros: number | null; refectionTronconEuros: number | null }
interface Donnees { semaine: Aggravation[]; annee: Refection[]; decisions: { objetId: string; choix: string; date: string }[]; couts: Couts }

export function PanneauRefaire({ onIncident }: { onIncident: (id: string) => void }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const charger = useCallback(() => appeler<Donnees>("/api/decisions").then(setD).catch((e) => setErreur(e.message)), []);
  useEffect(() => {
    charger();
  }, [charger]);
  async function tenter(action: () => Promise<unknown>) {
    setErreur(null);
    try {
      await action();
      await charger();
    } catch (e) {
      setErreur((e as Error).message);
    }
  }
  const decider = (r: Refection, choix: "accepte" | "refuse") => tenter(() => appeler("/api/decisions", { method: "POST", json: { objetType: "refection", objetId: r.id, choix, raison: null, proposition: { titre: r.titre, raison: r.raison } } }));

  return (
    <div className="space-y-5 p-4">
      <div>
        <h1 className="text-2xl">À refaire</h1>
        <p className="text-texte-2">Réparé 3 fois ou plus en 6 mois : faut-il encore reboucher ?</p>
      </div>
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}
      {!d && !erreur && <p className="text-texte-2">Chargement…</p>}
      {d && d.annee.length === 0 && <p className="rounded-[18px] bg-fond-2 p-4">Aucune panne répétée. Importez vos demandes déjà traitées pour les trouver.</p>}
      <ul className="space-y-3">
        {d?.annee.map((r) => {
          const decision = d.decisions.find((x) => x.objetId === r.id);
          return (
            <li key={r.id} className="carte space-y-3 p-4">
              <button className="flex w-full items-start gap-3 text-left" onClick={() => onIncident(r.incidentId)}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-attention text-white"><Repeat2 aria-hidden size={19} /></span>
                <span><span className="block text-lg leading-snug font-semibold">{r.titre.replace(/^Étudier une réfection\s*:\s*/, "")}</span><span className="text-texte-2">{r.dates.length} réparations du même type</span></span>
              </button>
              <ol className="flex flex-wrap gap-1.5" aria-label="Réparations">{r.dates.map((x, k) => <li key={k} className="etiquette bg-fond-2">{jourDit(x)}</li>)}</ol>
              {r.comparaison.calculable && <p className="rounded-[12px] bg-fond-2 p-3">{r.comparaison.texte}</p>}
              {decision ? (
                <p className="flex items-center gap-2 font-semibold"><Check aria-hidden size={18} className="text-correct" /> {decision.choix === "accepte" ? "Réfection à étudier" : "On continue à réparer"}</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button className="bouton-principal px-3" onClick={() => decider(r, "accepte")}>Étudier</button>
                  <button className="bouton-secondaire px-3" onClick={() => decider(r, "refuse")}><Wrench aria-hidden size={18} /> Réparer</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {d && <FormulaireCouts key={JSON.stringify(d.couts)} couts={d.couts} onEnregistrer={(c) => tenter(() => appeler("/api/couts", { method: "PUT", json: c }))} />}
      {d && d.semaine.length > 0 && (
        <section aria-labelledby="t-aggrave">
          <h2 id="t-aggrave" className="flex items-center gap-2 text-lg"><TrendingUp aria-hidden size={20} className="text-attention" /> S&apos;aggrave</h2>
          <ul className="mt-1 divide-y divide-bordure">{d.semaine.map((a) => <li key={a.id}><button className="w-full py-2 text-left" onClick={() => onIncident(a.incidentId)}><span className="font-semibold">{a.titre}</span><span className="block text-sm text-texte-2">{a.raison}</span></button></li>)}</ul>
        </section>
      )}
    </div>
  );
}

const enNombre = (s: string) => (Number(s.replace(",", ".")) > 0 ? Number(s.replace(",", ".")) : null);

function FormulaireCouts({ couts, onEnregistrer }: { couts: Couts; onEnregistrer: (c: Couts) => void }) {
  const [reparer, setReparer] = useState(String(couts.rebouchageEuros ?? ""));
  const [refaire, setRefaire] = useState(String(couts.refectionTronconEuros ?? ""));
  return (
    <details className="rounded-[18px] bg-fond-2 p-4" open={couts.rebouchageEuros !== null}>
      <summary className="cursor-pointer font-semibold">Vos coûts, pour comparer</summary>
      <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); onEnregistrer({ rebouchageEuros: enNombre(reparer), refectionTronconEuros: enNombre(refaire) }); }}>
        <label className="block text-sm font-semibold">Une réparation (€)<input className="champ mt-1 bg-white font-normal" inputMode="decimal" value={reparer} onChange={(e) => setReparer(e.target.value)} /></label>
        <label className="block text-sm font-semibold">Une réfection de rue (€)<input className="champ mt-1 bg-white font-normal" inputMode="decimal" value={refaire} onChange={(e) => setRefaire(e.target.value)} /></label>
        <button className="bouton-secondaire w-full bg-white">Comparer</button>
      </form>
    </details>
  );
}
