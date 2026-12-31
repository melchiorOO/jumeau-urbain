import type { Metadata } from "next";
import { PiedDePage } from "@/composants/PiedDePage";
import { EnTetePublic } from "../accueil/EnTetePublic";
import { Signaler } from "./Signaler";

export const metadata: Metadata = { title: "Signaler un problème" };

export default function PageSignaler() {
  return (
    <>
      <EnTetePublic />
      {/* Téléphone : plein écran. Écran large : une feuille posée sur le fond blé. */}
      <div className="flex flex-1 flex-col sm:items-center sm:bg-fond-2 sm:px-4 sm:py-12">
        <div className="flex w-full flex-1 flex-col sm:max-w-xl sm:flex-none sm:rounded-[18px] sm:bg-white sm:py-4 sm:shadow-moyenne"><Signaler /></div>
      </div>
      <PiedDePage />
    </>
  );
}
