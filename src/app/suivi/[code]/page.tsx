import type { Metadata } from "next";
import { Suspense } from "react";
import { EnTete } from "@/composants/EnTete";
import { Suivi } from "./Suivi";

export const metadata: Metadata = { title: "Suivi de mon signalement" };

export default function PageSuivi({ params }: { params: Promise<{ code: string }> }) {
  return (
    <>
      <EnTete espace="Habitant" compact />
      <Suspense fallback={<p className="p-6 text-texte-2">Chargement…</p>}>
        <Suivi params={params} />
      </Suspense>
    </>
  );
}
