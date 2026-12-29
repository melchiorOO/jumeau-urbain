"use client";
// Autour de moi : ce que je peux traiter dans un rayon de 500 m, du plus proche au plus loin.
import { distanceM, type Position } from "@/domaine/geo";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { couleurGravite, couleurScore } from "@/client/couleurs";
import { iconeDe } from "@/composants/icones-categories";

const RAYON_M = 500;

export function AutourDeMoi({ incidents, position, onIncident }: { incidents: IncidentVueAgent[]; position: Position | null; onIncident: (id: string) => void }) {
  if (!position) return <p className="rounded-[16px] bg-fond-2 p-4 text-lg">Activez « Ma position » ou « Simuler un trajet » pour voir ce qu&apos;il y a autour de vous.</p>;
  const proches = incidents
    .filter((i) => i.statut !== "resolu" && i.statut !== "rejete")
    .map((i) => ({ i, d: distanceM(position, i.position) }))
    .filter((x) => x.d <= RAYON_M)
    .sort((a, b) => a.d - b.d);
  return (
    <div>
      <h1 className="mb-2 text-xl">Autour de moi ({proches.length}, moins de 500 m)</h1>
      {proches.length === 0 && <p className="rounded-[14px] bg-fond-2 p-4">Rien d&apos;ouvert dans un rayon de 500 m.</p>}
      <ul className="space-y-2">
        {proches.map(({ i, d }) => { const Icone = iconeDe(i.categorie); return (
          <li key={i.id}>
            <button className="flex w-full items-center gap-3 rounded-[18px] bg-fond-2 p-3 text-left transition-colors hover:bg-marine-pale" onClick={() => onIncident(i.id)}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white shadow-legere" style={{ background: couleurGravite(i.gravite) }}><Icone aria-hidden size={22} strokeWidth={2.2} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold leading-snug">{i.titre ?? i.description}</span>
                <span className="block text-sm text-texte-2">{Math.round(d)} m · {i.libelleCategorie} · {i.libelleStatut}</span>
              </span>
              <span className="chiffres shrink-0 font-bold" style={{ color: couleurScore(i.score) }}>{i.score}</span>
            </button>
          </li>
        ); })}
      </ul>
    </div>
  );
}
