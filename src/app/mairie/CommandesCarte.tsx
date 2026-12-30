"use client";
// Boutons posés à droite de la carte, sous le zoom : 2D/3D, puis les filtres.
import { libellesFiltre, type Filtre } from "./filtres";

export function CommandesCarte({ vue3D, onVue3D, filtre, onFiltre }: { vue3D: boolean; onVue3D: (v: boolean) => void; filtre?: Filtre; onFiltre?: (f: Filtre) => void }) {
  return (
    <div className="absolute top-[112px] right-2.5 z-10 flex flex-col items-end gap-2">
      <button className="appui verre h-11 w-11 rounded-[12px] text-sm font-bold" onClick={() => onVue3D(!vue3D)} aria-pressed={vue3D} aria-label="Vue en 3D">{vue3D ? "2D" : "3D"}</button>
      {filtre && onFiltre && (
        <div role="radiogroup" aria-label="Incidents affichés" className="verre flex flex-col gap-1 rounded-[18px] p-1">
          {libellesFiltre.map((f) => (
            <button key={f.valeur} role="radio" aria-checked={filtre === f.valeur} onClick={() => onFiltre(f.valeur)}
              className={`appui min-h-11 rounded-[14px] px-3.5 text-sm font-semibold ${filtre === f.valeur ? "bg-marine text-white" : "hover:bg-marine-pale"}`}>
              {f.libelle}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
