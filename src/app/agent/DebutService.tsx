"use client";
// Première page de l'agent : rien d'autre qu'un bouton à glisser au centre. Il ouvre l'application.
import { BoutonGlisser } from "@/composants/mouvement/BoutonGlisser";

export function DebutService({ onCommencer }: { onCommencer: () => void }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-white px-6">
      <h1 className="sr-only">Commencer mon service</h1>
      <div className="monte w-full max-w-[400px]">
        <BoutonGlisser libelle="Start My Shift" onFini={onCommencer} />
      </div>
    </main>
  );
}
