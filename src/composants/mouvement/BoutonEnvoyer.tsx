"use client";
// Bouton « Envoyer » : l'avion en papier décolle à l'appui, trois points attendent la réponse
// (idée : beUI send-button, réécrite en CSS).
import { RotateCcw, Send } from "lucide-react";

export function BoutonEnvoyer({ envoi, reessayer, disabled, onClick }: { envoi: boolean; reessayer: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button className="bouton-principal relative w-full overflow-hidden py-4 text-xl" onClick={onClick} disabled={disabled || envoi} aria-busy={envoi}>
      {envoi ? (
        <>
          <Send aria-hidden className="decolle absolute left-[calc(50%-3.2rem)]" />
          <span className="flex items-center gap-1.5" aria-label="Envoi en cours">
            <span className="point-attente" /><span className="point-attente" /><span className="point-attente" />
          </span>
        </>
      ) : (
        <>
          {reessayer ? <RotateCcw aria-hidden /> : <Send aria-hidden />} {reessayer ? "Réessayer" : "Envoyer"}
        </>
      )}
    </button>
  );
}
