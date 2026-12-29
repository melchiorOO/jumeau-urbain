"use client";
// Historique : réparations sur la carte et lieux à pannes répétées.
import { useEffect, useState } from "react";
import { appeler } from "@/client/api";
import type { IncidentVueAgent } from "@/client/useJumeau";

interface Prop { id: string; incidentId: string; titre: string; raison: string }

export function PanneauHistorique({ incidents, onIncident }: { incidents: IncidentVueAgent[]; onIncident: (id: string) => void }) {
  const [repetees, setRepetees] = useState<Prop[] | null>(null);
  useEffect(() => {
    appeler<{ annee: Prop[] }>("/api/decisions").then((d) => setRepetees(d.annee.filter((p) => p.id.startsWith("refection")))).catch(() => setRepetees([]));
  }, []);
  const resolus = incidents.filter((i) => i.statut === "resolu").sort((a, b) => (b.resoluLe ?? "").localeCompare(a.resoluLe ?? ""));
  return (
    <div className="space-y-5 p-4">
      <h1 className="text-xl">Historique</h1>
      <p className="text-sm text-texte-2">Un incident résolu quitte la carte principale et rejoint l&apos;historique : rien n&apos;est supprimé. Les cercles verts sur la carte sont les réparations.</p>
      <section aria-labelledby="t-rep">
        <h2 id="t-rep" className="mb-2 text-base">Pannes répétées</h2>
        {!repetees && <p className="text-texte-2">Chargement…</p>}
        {repetees?.length === 0 && <p className="text-sm text-texte-2">Aucun lieu avec 3 réparations du même type en 6 mois.</p>}
        <ul className="space-y-2">
          {repetees?.map((p) => (
            <li key={p.id} className="carte p-3">
              <button className="text-left font-semibold hover:underline" onClick={() => onIncident(p.incidentId)}>{p.titre}</button>
              <p className="text-sm">{p.raison}</p>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="t-res">
        <h2 id="t-res" className="mb-2 text-base">Réparations récentes ({resolus.length})</h2>
        <ul className="divide-y divide-bordure text-sm">
          {resolus.slice(0, 50).map((i) => (
            <li key={i.id}>
              <button className="w-full py-2 text-left hover:bg-marine-pale" onClick={() => onIncident(i.id)}>
                <span className="font-semibold">{i.description}</span>
                <span className="block text-texte-2">Réparé le {new Date(i.resoluLe!).toLocaleDateString("fr-FR")} · {i.libelleCategorie}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
