"use client";
// Réglages de la distribution : comment répartir, à partir de quelle heure, combien d'arrêts. Enregistrés aussitôt.
import { SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { appeler } from "@/client/api";
import { Segments } from "@/composants/mouvement/Segments";
import type { ReglagesTournees } from "@/serveur/reglages-tournees";

export function ReglagesDistribution({ reglages, onChange }: { reglages: ReglagesTournees; onChange: (r: ReglagesTournees) => void }) {
  async function regler(champs: Partial<Pick<ReglagesTournees, "mode" | "heureDebut" | "arretsMax" | "dureeMin">>) {
    try {
      onChange(await appeler<ReglagesTournees>("/api/reglages-tournees", { method: "PATCH", json: champs }));
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  return (
    <details className="rounded-[18px] bg-fond-2 p-4">
      <summary className="flex cursor-pointer items-center gap-2 font-semibold"><SlidersHorizontal aria-hidden size={18} /> Réglages</summary>
      <div className="mt-4 space-y-4">
        <div>
          <p className="mb-1 font-semibold">Répartition</p>
          <Segments libelle="Répartition" fond="bg-white" sombre valeur={reglages.mode} onChange={(mode) => regler({ mode })} options={[{ valeur: "equilibre", libelle: "Équilibrée" }, { valeur: "metier", libelle: "Selon le métier" }] as const} />
        </div>
        <label className="block font-semibold">Pas avant<input type="time" className="champ mt-1 bg-white font-normal" value={reglages.heureDebut} onChange={(e) => e.target.value && regler({ heureDebut: e.target.value })} /></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="font-semibold">Arrêts au plus
            <select className="champ mt-1 bg-white font-normal" value={reglages.arretsMax} onChange={(e) => regler({ arretsMax: Number(e.target.value) })}>{[2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n}>{n}</option>)}</select>
          </label>
          <label className="font-semibold">Temps au plus
            <select className="champ mt-1 bg-white font-normal" value={reglages.dureeMin} onChange={(e) => regler({ dureeMin: Number(e.target.value) })}>{[60, 90, 120, 150, 180, 240, 360, 480].map((n) => <option key={n} value={n}>{Math.floor(n / 60)} h{n % 60 ? ` ${n % 60}` : ""}</option>)}</select>
          </label>
        </div>
      </div>
    </details>
  );
}
