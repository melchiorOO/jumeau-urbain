"use client";
// Choix entre quelques options : la pastille blanche glisse vers l'option choisie
// (transitions.dev, tabs sliding). Au premier affichage elle se pose sans animation.
import { useLayoutEffect, useRef, useState } from "react";

interface Option<T extends string> { valeur: T; libelle: string }

export function Segments<T extends string>({ options, valeur, onChange, libelle, fond, sombre }: {
  options: readonly Option<T>[]; valeur: T; onChange: (v: T) => void; libelle: string; fond?: string; sombre?: boolean;
}) {
  const boutons = useRef(new Map<T, HTMLButtonElement>());
  const [pastille, setPastille] = useState<{ x: number; l: number; anime: boolean } | null>(null);

  useLayoutEffect(() => {
    const placer = (anime: boolean) => {
      const b = boutons.current.get(valeur);
      if (b) setPastille({ x: b.offsetLeft, l: b.offsetWidth, anime });
    };
    placer(pastille !== null);
    const surRedimension = () => placer(false);
    window.addEventListener("resize", surRedimension);
    return () => window.removeEventListener("resize", surRedimension);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seule la valeur choisie déplace la pastille
  }, [valeur]);

  return (
    <div role="radiogroup" aria-label={libelle} className={`relative flex gap-1 rounded-full p-1 text-sm font-semibold ${fond ?? "bg-fond-2"}`}>
      {pastille && (
        <span
          aria-hidden
          className={`absolute top-1 bottom-1 left-0 rounded-full shadow-legere ${sombre ? "bg-marine" : "bg-white"} ${pastille.anime ? "transition-[translate,width] duration-[250ms] ease-[var(--courbe-douce)]" : ""}`}
          style={{ translate: `${pastille.x}px 0`, width: pastille.l }}
        />
      )}
      {options.map((o) => (
        <button
          key={o.valeur}
          ref={(el) => { if (el) boutons.current.set(o.valeur, el); else boutons.current.delete(o.valeur); }}
          type="button"
          role="radio"
          aria-checked={valeur === o.valeur}
          onClick={() => onChange(o.valeur)}
          className={`relative z-[1] flex-1 rounded-full px-3 py-1.5 whitespace-nowrap transition-colors duration-200 ${valeur === o.valeur ? (sombre ? "text-white" : "text-titre") : "text-texte-2 hover:text-texte"}`}
        >
          {o.libelle}
        </button>
      ))}
    </div>
  );
}
