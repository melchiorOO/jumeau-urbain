"use client";
// À vérifier et rejetés : cas douteux (confiance basse, capteur, « peut-être réparé ») et contenus écartés.
import { useEffect, useState } from "react";
import { appeler } from "@/client/api";
import type { IncidentVueAgent } from "@/client/useJumeau";

interface Rejete { id: string; texte: string | null; creeLe: string; traitement: string; motif: string | null; photo: string | null }

export function PanneauAVerifier({ incidents, onIncident, onChange }: { incidents: IncidentVueAgent[]; onIncident: (id: string) => void; onChange: () => void }) {
  const [rejetes, setRejetes] = useState<Rejete[] | null>(null);
  useEffect(() => {
    appeler<Rejete[]>("/api/rejetes").then(setRejetes).catch(() => setRejetes([]));
  }, []);
  const douteux = incidents.filter((i) => i.statut === "a_verifier" || i.statut === "peut_etre_repare").sort((a, b) => b.score - a.score);
  return (
    <div className="space-y-5 p-4">
      <h1 className="text-xl">À vérifier</h1>
      <section>
        <h2 className="mb-2 text-base">Cas douteux ({douteux.length})</h2>
        <ul className="divide-y divide-bordure text-sm">
          {douteux.map((i) => (
            <li key={i.id}>
              <button className="w-full py-2 text-left hover:bg-marine-pale" onClick={() => onIncident(i.id)}>
                <span className="font-semibold">{i.titre ?? i.description}</span>
                <span className="block text-texte-2">{i.libelleStatut} · confiance {Math.round(i.confiance * 100)} % · origine {i.origine}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-2 text-base">Rejetés : photos hors sujet et demandes de police</h2>
        <p className="mb-2 text-xs text-texte-2">Accès restreint à la mairie. Ces contenus n&apos;apparaissent pas sur le jumeau.</p>
        {!rejetes && <p className="text-texte-2">Chargement…</p>}
        {rejetes?.length === 0 && <p className="text-sm text-texte-2">Rien d&apos;écarté.</p>}
        <ul className="space-y-2 text-sm">
          {rejetes?.map((r) => (
            <li key={r.id} className="carte flex gap-3 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {r.photo && <img src={r.photo} alt="Photo écartée" className="h-16 w-16 rounded object-cover" />}
              <span>
                <span className="font-semibold">{r.traitement === "police" ? "Relève de la police" : "Photo écartée"}</span>
                <span className="block text-texte-2">{r.motif ?? ""} {r.texte ? `« ${r.texte} »` : ""}</span>
                <span className="block text-xs text-texte-2">{new Date(r.creeLe).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <button className="bouton-discret" onClick={onChange}>Actualiser</button>
    </div>
  );
}
