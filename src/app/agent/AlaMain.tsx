"use client";
// Tournée « à la main » : l'agent choisit lui-même ses arrêts autour de lui, l'outil calcule l'ordre.
import { useState } from "react";
import { Check, Plus, Route as IconeRoute } from "lucide-react";
import { appeler } from "@/client/api";
import { distanceM, type Position } from "@/domaine/geo";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { Tournee } from "@/composants/EditeurTournee";
import { couleurGravite, couleurScore } from "@/client/couleurs";
import { iconeDe } from "@/composants/icones-categories";

const RAYON_M = 1500;
const MAX_ARRETS = 6;

export function AlaMain({ incidents, position, centre, onIncident, onCree }: { incidents: IncidentVueAgent[]; position: Position | null; centre: Position; onIncident: (id: string) => void; onCree: (t: Tournee) => void }) {
  const [choisis, setChoisis] = useState<string[]>([]);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const depuis = position ?? centre;
  const proches = incidents
    .filter((i) => i.statut !== "resolu" && i.statut !== "rejete" && i.gravite < 5)
    .map((i) => ({ i, d: distanceM(depuis, i.position) }))
    .filter((x) => x.d <= RAYON_M)
    .sort((a, b) => a.d - b.d)
    .slice(0, 40);
  const basculer = (id: string) => setChoisis((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length >= MAX_ARRETS ? l : [...l, id]));

  async function creer() {
    setOccupe(true);
    setErreur(null);
    try {
      const r = await appeler<{ id: string }>("/api/tournees", { method: "POST", json: { equipe: "Ma tournée à la main", heureDebut: new Date().toTimeString().slice(0, 5), depot: depuis } });
      await appeler(`/api/tournees/${r.id}`, { method: "PATCH", json: { action: "ordre", ordreIds: choisis } });
      onCree(await appeler<Tournee>(`/api/tournees/${r.id}`));
      setChoisis([]);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setOccupe(false);
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-xl">À la main</h2>
        <p className="text-texte-2">Choisissez jusqu&apos;à {MAX_ARRETS} arrêts {position ? "autour de vous" : "autour du centre-ville"} ; l&apos;ordre le plus court est calculé pour vous.</p>
      </div>
      {proches.length === 0 && <p className="rounded-[16px] bg-fond-2 p-4">Rien d&apos;ouvert dans un rayon de 1,5 km.</p>}
      <ul className="space-y-2">
        {proches.map(({ i, d }) => {
          const Icone = iconeDe(i.categorie);
          const pris = choisis.includes(i.id);
          return (
            <li key={i.id} className={`flex items-center gap-3 rounded-[18px] border-2 p-2.5 transition-colors ${pris ? "border-marine bg-white" : "border-transparent bg-fond-2"}`}>
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => onIncident(i.id)}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-legere" style={{ background: couleurGravite(i.gravite) }}><Icone aria-hidden size={20} strokeWidth={2.2} /></span>
                <span className="min-w-0">
                  <span className="block truncate text-lg font-semibold leading-snug">{i.titre ?? i.description}</span>
                  <span className="chiffres block text-sm text-texte-2">{Math.round(d)} m · priorité <b style={{ color: couleurScore(i.score) }}>{i.score}</b></span>
                </span>
              </button>
              <button
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full transition-colors ${pris ? "bg-marine text-white" : "bg-white text-marine shadow-legere"}`}
                onClick={() => basculer(i.id)}
                aria-pressed={pris}
                aria-label={pris ? `Retirer « ${i.description} » de ma tournée` : `Ajouter « ${i.description} » à ma tournée`}
                disabled={!pris && choisis.length >= MAX_ARRETS}
              >
                {pris ? <Check aria-hidden size={24} /> : <Plus aria-hidden size={24} />}
              </button>
            </li>
          );
        })}
      </ul>
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}
      {choisis.length > 0 && (
        <div className="sticky -bottom-4 z-20 -mx-4 border-t border-bordure bg-white/95 px-4 py-3 backdrop-blur">
          <button className="bouton-principal w-full py-4 text-lg" onClick={creer} disabled={occupe}>
            <IconeRoute aria-hidden /> {occupe ? "Calcul…" : `Créer ma tournée (${choisis.length} arrêt${choisis.length > 1 ? "s" : ""})`}
          </button>
        </div>
      )}
    </div>
  );
}
