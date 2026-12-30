"use client";
// Champ secret avec un œil pour afficher ou masquer (idée : beUI password-reveal).
// L'œil se ferme et s'ouvre en fondu flouté ; le texte réapparaît d'un léger glissement.
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function ChampSecret({ valeur, onChange, placeholder }: { valeur: string; onChange: (v: string) => void; placeholder?: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="relative mt-1 block">
      <input
        key={visible ? "clair" : "masque"}
        className={`champ bg-white pr-12 font-mono ${visible ? "monte" : ""}`}
        type={visible ? "text" : "password"}
        autoComplete="off"
        spellCheck={false}
        value={valeur}
        onChange={(e) => onChange(e.target.value.trim())}
        placeholder={placeholder}
      />
      <button
        type="button"
        className="appui absolute top-1/2 right-1.5 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-texte-2 hover:bg-fond-2 hover:text-texte"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Masquer la clé" : "Afficher la clé"}
        aria-pressed={visible}
      >
        <Eye aria-hidden size={20} className={`col-start-1 row-start-1 transition-[opacity,scale,filter] duration-200 ${visible ? "scale-100 opacity-100 blur-0" : "scale-50 opacity-0 blur-[2px]"}`} />
        <EyeOff aria-hidden size={20} className={`col-start-1 row-start-1 transition-[opacity,scale,filter] duration-200 ${visible ? "scale-50 opacity-0 blur-[2px]" : "scale-100 opacity-100 blur-0"}`} />
      </button>
    </span>
  );
}
