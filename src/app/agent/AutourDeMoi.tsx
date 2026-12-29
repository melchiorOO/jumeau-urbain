"use client";
// Autour de moi : ce que je peux traiter dans un rayon de 500 m, du plus proche au plus loin.
import { distanceM, type Position } from "@/domaine/geo";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { couleurScore } from "@/client/couleurs";

const RAYON_M = 500;

export function AutourDeMoi({ incidents, position, onIncident }: { incidents: IncidentVueAgent[]; position: Position | null; onIncident: (id: string) => void }) {
  if (!position) return <p className="m-3 rounded-[14px] bg-fond-2 p-4 text-lg">Activez « Ma position » ou « Simuler un trajet » pour voir ce qu&apos;il y a autour de vous.</p>;
  const proches = incidents
    .filter((i) => i.statut !== "resolu" && i.statut !== "rejete")
    .map((i) => ({ i, d: distanceM(position, i.position) }))
    .filter((x) => x.d <= RAYON_M)
    .sort((a, b) => a.d - b.d);
  return (
    <div className="p-3">
      <h1 className="mb-2 text-xl">Autour de moi ({proches.length}, moins de 500 m)</h1>
      {proches.length === 0 && <p className="rounded-[14px] bg-fond-2 p-4">Rien d&apos;ouvert dans un rayon de 500 m.</p>}
      <ul className="space-y-2">
        {proches.map(({ i, d }) => (
          <li key={i.id}>
            <button className="carte flex w-full items-center gap-3 p-3 text-left" onClick={() => onIncident(i.id)}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white" style={{ background: couleurScore(i.score) }}>{i.score}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold leading-snug">{i.titre ?? i.description}</span>
                <span className="block text-sm text-texte-2">{Math.round(d)} m · {i.libelleCategorie} · {i.libelleStatut}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
