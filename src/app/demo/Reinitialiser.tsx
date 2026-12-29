"use client";
import { useState } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { appeler, ErreurAppel } from "@/client/api";

/** Remet les données de démonstration à zéro. Réservé à la mairie (vérifié par le serveur). */
export function Reinitialiser() {
  const [etat, setEtat] = useState<"repos" | "en_cours" | "fait" | "refuse" | "erreur">("repos");
  const [detail, setDetail] = useState("");
  async function lancer() {
    setEtat("en_cours");
    try {
      const r = await appeler<{ incidents: number }>("/api/demo", { method: "POST", json: { action: "charger" } });
      setDetail(`${r.incidents} incidents ouverts.`);
      setEtat("fait");
    } catch (e) {
      if (e instanceof ErreurAppel && (e.status === 401 || e.status === 403)) setEtat("refuse");
      else { setDetail(e instanceof Error ? e.message : String(e)); setEtat("erreur"); }
    }
  }
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
      <button className="bouton-secondaire" onClick={lancer} disabled={etat === "en_cours"}>
        <RotateCcw aria-hidden size={18} /> {etat === "en_cours" ? "Réinitialisation…" : "Réinitialiser les données de démo"}
      </button>
      <p role="status" className="text-sm text-texte-2">
        {etat === "fait" && <>Données de démonstration rechargées. {detail} Les signalements de terrain sont gardés.</>}
        {etat === "refuse" && <>Réservé à la mairie : <Link href="/mairie" className="font-semibold text-marine underline">entrez le code mairie</Link>, puis revenez ici.</>}
        {etat === "erreur" && <>Échec : {detail}</>}
        {etat === "repos" && <>Retire les incidents synthétiques et en recrée un jeu neuf. Les signalements de terrain restent.</>}
      </p>
    </div>
  );
}
