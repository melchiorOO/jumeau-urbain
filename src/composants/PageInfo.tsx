import type { ReactNode } from "react";
import { EnTete } from "@/composants/EnTete";
import { PiedDePage } from "@/composants/PiedDePage";

/** Gabarit des pages d'information : une colonne de lecture, titre et chapeau. */
export function PageInfo({ titre, chapeau, mention, children }: { titre: string; chapeau?: string; mention?: string; children: ReactNode }) {
  return (
    <>
      <EnTete />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:py-14">
        {mention && <p className="etiquette mb-3 bg-[#fdf3ea] text-[#7a3f06]">{mention}</p>}
        <h1 className="text-3xl leading-tight sm:text-4xl">{titre}</h1>
        {chapeau && <p className="mt-3 text-lg text-texte-2">{chapeau}</p>}
        <div className="texte-long mt-8">{children}</div>
      </main>
      <PiedDePage />
    </>
  );
}
