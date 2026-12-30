"use client";
// Bouton à glisser, façon validation de commande : l'action ne part que si la poignée arrive au bout.
// Relâchée avant, elle revient au départ. Clavier et lecteur d'écran : un vrai bouton, qui apparaît
// quand il reçoit le focus, fait la même chose sans glisser.
import { useRef, useState } from "react";
import { ChevronsRight, LoaderCircle } from "lucide-react";

const HAUTEUR = 72;
const MARGE = 6;
const POIGNEE = HAUTEUR - 2 * MARGE;
/** Le bout, à un doigt près : il faut vraiment toucher la fin de la piste. */
const TOLERANCE_PX = 4;

interface Props {
  libelle: string;
  /** Texte du bouton équivalent (clavier, lecteur d'écran). Par défaut : le libellé. */
  libelleAccessible?: string;
  onFini: () => void;
  occupe?: boolean;
  disabled?: boolean;
}

export function BoutonGlisser({ libelle, libelleAccessible, onFini, occupe = false, disabled = false }: Props) {
  const piste = useRef<HTMLDivElement>(null);
  const depart = useRef(0);
  const [x, setX] = useState<number | null>(null); // null : personne ne tient la poignée
  const [course, setCourse] = useState(0);
  const inactif = disabled || occupe;
  const progression = occupe ? 1 : x !== null && course > 0 ? x / course : 0;

  function saisir(e: React.PointerEvent<HTMLDivElement>) {
    if (inactif || !piste.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    depart.current = e.clientX;
    setCourse(piste.current.clientWidth - POIGNEE - 2 * MARGE);
    setX(0);
  }
  const borner = (clientX: number) => Math.max(0, Math.min(course, clientX - depart.current));
  function lacher(e: React.PointerEvent<HTMLDivElement>) {
    if (x === null) return;
    const arrive = course > 0 && borner(e.clientX) >= course - TOLERANCE_PX;
    setX(null);
    if (arrive) onFini();
  }

  return (
    <div className="relative">
      <div
        ref={piste}
        aria-hidden
        className={`relative overflow-hidden rounded-full bg-marine select-none ${disabled ? "opacity-40" : ""}`}
        style={{ height: HAUTEUR }}
      >
        {/* La partie parcourue se remplit de bleu ciel derrière la poignée. */}
        <span
          className={`absolute inset-y-0 left-0 rounded-full bg-corail ${x === null ? "transition-[width] duration-300 ease-[var(--courbe-douce)]" : ""}`}
          style={{ width: occupe ? "100%" : `${POIGNEE + 2 * MARGE + (x ?? 0)}px`, opacity: progression > 0 ? 1 : 0 }}
        />
        <span className="glisser-texte absolute inset-0 flex items-center justify-center pr-6 pl-[76px] text-center text-lg leading-tight font-bold text-white" style={{ opacity: Math.max(0, 1 - progression * 1.6) }}>
          {libelle}
        </span>
        <div
          data-poignee
          onPointerDown={saisir}
          onPointerMove={(e) => x !== null && setX(borner(e.clientX))}
          onPointerUp={lacher}
          onPointerCancel={() => setX(null)}
          className={`absolute flex touch-none items-center justify-center rounded-full bg-white text-marine shadow-moyenne ${inactif ? "" : "cursor-grab active:cursor-grabbing"} ${x === null ? "transition-[left] duration-300 ease-[var(--courbe-douce)]" : ""}`}
          style={{ top: MARGE, width: POIGNEE, height: POIGNEE, left: occupe ? `calc(100% - ${POIGNEE + MARGE}px)` : MARGE + (x ?? 0) }}
        >
          {occupe ? <LoaderCircle size={26} className="tourne" /> : <ChevronsRight size={28} strokeWidth={2.6} />}
        </div>
      </div>
      <button
        type="button"
        className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:inset-0 focus-visible:z-10 focus-visible:flex focus-visible:items-center focus-visible:justify-center focus-visible:rounded-full focus-visible:bg-corail focus-visible:text-lg focus-visible:font-bold focus-visible:text-marine"
        onClick={onFini}
        disabled={inactif}
        aria-busy={occupe}
      >
        {libelleAccessible ?? libelle}
      </button>
    </div>
  );
}
