"use client";
// Bouton « Refaire » : la flèche recule, prend son élan et tourne tant que le calcul dure,
// puis une coche dit que c'est à jour (idée : beUI refresh-button, réécrite en CSS).
import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

const DUREE_COCHE_MS = 1400;

export function BoutonRafraichir({ libelle, occupe, onClick, className }: { libelle: string; occupe: boolean; onClick: () => void; className?: string }) {
  const [fini, setFini] = useState(false);
  const etaitOccupe = useRef(false);

  // Quand le calcul se termine, la coche s'affiche un instant.
  useEffect(() => {
    if (etaitOccupe.current && !occupe) {
      const debut = setTimeout(() => setFini(true), 0);
      const fin = setTimeout(() => setFini(false), DUREE_COCHE_MS);
      etaitOccupe.current = false;
      return () => { clearTimeout(debut); clearTimeout(fin); };
    }
    if (occupe) etaitOccupe.current = true;
  }, [occupe]);

  return (
    <button className={className ?? "bouton-discret w-full py-3"} onClick={onClick} disabled={occupe} aria-busy={occupe}>
      {fini ? (
        <svg aria-hidden viewBox="0 0 24 24" width="22" height="22" className="coche text-correct" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      ) : (
        <RefreshCw aria-hidden size={20} className={occupe ? "tourne" : ""} />
      )}
      {fini ? "À jour" : libelle}
    </button>
  );
}
