// /dev : les trois liens et le réglage de la clé IA. Réservée à ce PC (vérifié côté serveur).
import type { Metadata } from "next";
import { PanneauDev } from "./PanneauDev";

export const metadata: Metadata = { title: "Pour le développement", robots: { index: false } };

export default function PageDev() {
  return (
    <main className="mx-auto w-full max-w-[640px] px-4 py-8">
      <p className="text-sm font-semibold text-texte-2">Jumeau urbain · développement</p>
      <h1 className="mt-1 text-3xl">Liens et clé IA</h1>
      <PanneauDev />
    </main>
  );
}
