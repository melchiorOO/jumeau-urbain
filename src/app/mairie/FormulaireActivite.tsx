"use client";
// Ajouter une activité : chaque semaine (nettoyage après le marché) ou une seule fois (montage du marché de Noël).
import { useState } from "react";
import { Plus } from "lucide-react";
import { Segments } from "@/composants/mouvement/Segments";
import { JOURS, type Activite } from "@/domaine/emploi-du-temps";

export function ChoixJours({ valeur, onChange }: { valeur: number[]; onChange: (j: number[]) => void }) {
  return (
    <div role="group" aria-label="Jours" className="flex justify-between gap-1">
      {JOURS.map((nom, k) => {
        const pris = valeur.includes(k + 1);
        return (
          <button key={nom} type="button" aria-pressed={pris} aria-label={nom} className={`appui h-11 min-w-0 flex-1 rounded-full text-sm font-bold ${pris ? "bg-marine text-white" : "bg-white"}`}
            onClick={() => onChange(pris ? valeur.filter((j) => j !== k + 1) : [...valeur, k + 1].sort())}>
            {nom[0].toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}

export function FormulaireActivite({ onAjouter }: { onAjouter: (a: Omit<Activite, "id" | "agentId">) => Promise<boolean> }) {
  const [sorte, setSorte] = useState<"recurrente" | "ponctuelle">("recurrente");
  const [titre, setTitre] = useState("");
  const [jours, setJours] = useState<number[]>([]);
  const [date, setDate] = useState("");
  const [debut, setDebut] = useState("08:00");
  const [fin, setFin] = useState("10:00");
  const [envoi, setEnvoi] = useState(false);
  const recurrente = sorte === "recurrente";
  const complet = titre.trim() && (recurrente ? jours.length : date) && debut < fin;

  async function ajouter(e: React.FormEvent) {
    e.preventDefault();
    if (envoi) return;
    setEnvoi(true);
    const ajoute = await onAjouter({ titre: titre.trim(), jours: recurrente ? jours : null, date: recurrente ? null : date, debut, fin });
    setEnvoi(false);
    if (!ajoute) return;
    setTitre("");
    setJours([]);
    setDate("");
  }

  return (
    <form onSubmit={ajouter} aria-label="Ajouter une activité" className="space-y-3 rounded-[18px] bg-fond-2 p-4">
      <h2 className="text-lg">Ajouter une activité</h2>
      <Segments libelle="Fréquence" fond="bg-white" sombre valeur={sorte} onChange={setSorte} options={[{ valeur: "recurrente", libelle: "Chaque semaine" }, { valeur: "ponctuelle", libelle: "Une seule fois" }] as const} />
      <input className="champ bg-white" value={titre} maxLength={80} onChange={(e) => setTitre(e.target.value)} aria-label="Activité" placeholder={recurrente ? "ex. : nettoyage après le marché" : "ex. : montage du marché de Noël"} />
      {recurrente ? <ChoixJours valeur={jours} onChange={setJours} /> : <input type="date" className="champ bg-white" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />}
      <div className="grid grid-cols-2 gap-2">
        <label className="font-semibold">De<input type="time" className="champ mt-1 bg-white py-2 font-normal" value={debut} onChange={(e) => setDebut(e.target.value)} /></label>
        <label className="font-semibold">À<input type="time" className="champ mt-1 bg-white py-2 font-normal" value={fin} onChange={(e) => setFin(e.target.value)} /></label>
      </div>
      <button className="bouton-principal w-full" disabled={!complet || envoi}><Plus aria-hidden size={18} /> {envoi ? "Ajout…" : "Ajouter"}</button>
    </form>
  );
}
