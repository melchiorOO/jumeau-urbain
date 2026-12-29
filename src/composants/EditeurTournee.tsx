"use client";
// Tournée proposée : arrêts numérotés avec leur raison. L'humain déplace, retire, ajoute, puis valide.
import { useEffect, useMemo, useState } from "react";
import { ArrowUp, ArrowDown, Trash2, Plus, Check, X, AlertTriangle, Info } from "lucide-react";
import { appeler } from "@/client/api";
import type { ResultatTournee } from "@/domaine/tournee";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { Position } from "@/domaine/geo";
import { couleurScore } from "@/client/couleurs";

export interface Tournee {
  id: string;
  equipe: string;
  statut: string;
  creeLe: string;
  actuelle: ResultatTournee;
  proposition: ResultatTournee;
  depot: Position;
}

export const km = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(m)} m`);
export const duree = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, "0")}` : `${Math.round(min)} min`);

export function traceDe(t: { actuelle: ResultatTournee }, incidents: IncidentVueAgent[]) {
  const pos = new Map(incidents.map((i) => [i.id, i.position]));
  return {
    trace: t.actuelle.trace,
    arrets: t.actuelle.arrets.map((a) => ({ position: pos.get(a.incidentId)!, ordre: a.ordre })).filter((a) => a.position),
  };
}

export function EditeurTournee({
  tournee,
  incidents,
  onChange,
  onIncident,
  onTrace,
  grand = false,
}: {
  tournee: Tournee;
  incidents: IncidentVueAgent[];
  onChange: (t: Tournee) => void;
  onIncident?: (id: string) => void;
  onTrace?: (t: ReturnType<typeof traceDe> | null) => void;
  grand?: boolean;
}) {
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ajout, setAjout] = useState("");
  const parId = useMemo(() => new Map(incidents.map((i) => [i.id, i])), [incidents]);
  const r = tournee.actuelle;
  const p = tournee.proposition;
  const modifiable = tournee.statut === "proposee";

  useEffect(() => {
    onTrace?.(traceDe(tournee, incidents));
    // Le tracé suit la tournée affichée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tournee]);

  async function nouvelOrdre(ids: string[]) {
    setOccupe(true);
    setErreur(null);
    try {
      const x = await appeler<{ actuelle: ResultatTournee }>(`/api/tournees/${tournee.id}`, { method: "PATCH", json: { action: "ordre", ordreIds: ids } });
      onChange({ ...tournee, actuelle: x.actuelle });
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setOccupe(false);
    }
  }
  async function decider(action: "valider" | "refuser") {
    setOccupe(true);
    try {
      await appeler(`/api/tournees/${tournee.id}`, { method: "PATCH", json: { action, raison: null } });
      onChange({ ...tournee, statut: action === "valider" ? "validee" : "refusee" });
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setOccupe(false);
    }
  }

  const ids = r.arrets.map((a) => a.incidentId);
  const deplacer = (k: number, d: -1 | 1) => {
    const n = [...ids];
    [n[k], n[k + d]] = [n[k + d], n[k]];
    nouvelOrdre(n);
  };
  const ajoutables = incidents.filter((i) => i.statut !== "resolu" && i.statut !== "rejete" && i.gravite < 5 && !ids.includes(i.id)).sort((a, b) => b.score - a.score).slice(0, 40);
  const gain = r.distanceAllersRetoursM - r.distanceTotaleM;
  const btn = grand ? "h-14 w-14" : "h-9 w-9";

  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-[10px] bg-fond-2 p-2"><dt className="text-xs text-texte-2">Arrêts</dt><dd className="text-xl font-bold">{r.arrets.length}</dd></div>
        <div className="rounded-[10px] bg-fond-2 p-2"><dt className="text-xs text-texte-2">Distance</dt><dd className="text-xl font-bold">{km(r.distanceTotaleM)}</dd></div>
        <div className="rounded-[10px] bg-fond-2 p-2"><dt className="text-xs text-texte-2">Durée</dt><dd className="text-xl font-bold">{duree(r.dureeTotaleMin)}</dd></div>
      </dl>
      {r.arrets.length > 0 && (
        <p className="text-sm text-texte-2">
          Mêmes interventions en allers-retours séparés depuis le dépôt : {km(r.distanceAllersRetoursM)}
          {gain > 0 && <> , soit <strong className="text-texte">{km(gain)} évités</strong></>}.
          {(r.distanceTotaleM !== p.distanceTotaleM || r.arrets.length !== p.arrets.length) && <> Proposition d&apos;origine : {p.arrets.length} arrêts, {km(p.distanceTotaleM)}, {duree(p.dureeTotaleMin)}.</>}
        </p>
      )}
      {r.distancesApproximatives && (
        <p className="flex gap-2 rounded-[10px] bg-[#fdf3ea] p-2 text-sm text-[#7a3f06]"><Info aria-hidden size={16} className="mt-0.5 shrink-0" />Certaines distances sont estimées à vol d&apos;oiseau × 1,3 (rues non reliées dans le fichier ville).</p>
      )}
      {r.alertesAstreinte.length > 0 && (
        <div className="rounded-[10px] bg-danger p-2 text-sm text-white">
          <p className="flex items-center gap-1 font-semibold"><AlertTriangle aria-hidden size={16} /> Hors tournée, astreinte alertée (simulée) :</p>
          <ul>{r.alertesAstreinte.map((a) => <li key={a.incidentId}>{parId.get(a.incidentId)?.description ?? a.incidentId}</li>)}</ul>
        </div>
      )}
      {r.arrets.length === 0 && <p className="rounded-[10px] bg-fond-2 p-3 text-texte-2">Aucun arrêt : rien à traiter pour ces réglages.</p>}
      <ol className="space-y-2">
        {r.arrets.map((a, k) => {
          const i = parId.get(a.incidentId);
          return (
            <li key={a.incidentId} className={`carte flex gap-3 ${grand ? "p-3" : "p-2"}`}>
              <span className={`flex shrink-0 items-center justify-center rounded-full bg-marine font-bold text-white ${grand ? "h-12 w-12 text-xl" : "h-8 w-8"}`}>{a.ordre}</span>
              <div className="min-w-0 flex-1">
                <button className={`text-left font-semibold hover:underline ${grand ? "text-lg" : ""}`} onClick={() => onIncident?.(a.incidentId)}>
                  {i?.description ?? "Incident"}
                </button>
                <p className={grand ? "mt-0.5 text-texte" : "text-sm text-texte-2"}>{a.raison}</p>
                <p className={`mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 chiffres ${grand ? "text-sm text-texte" : "text-xs text-texte-2"}`}>
                  <span className="font-bold">{a.arriveeEstimee}</span>
                  <span>{km(a.distanceDepuisPrecedentM)} depuis l&apos;arrêt précédent</span>
                  <span>{a.dureeInterventionMin}&nbsp;min sur place</span>
                  {i && <span className="etiquette border border-bordure bg-white text-texte">priorité <span style={{ color: couleurScore(i.score) }} className="font-bold">{i.score}</span></span>}
                </p>
              </div>
              {modifiable && (
                <div className="flex shrink-0 flex-col gap-1">
                  <button className={`bouton-discret ${btn} p-0`} disabled={occupe || k === 0} onClick={() => deplacer(k, -1)} aria-label={`Monter l'arrêt ${a.ordre}`}><ArrowUp aria-hidden size={18} /></button>
                  <button className={`bouton-discret ${btn} p-0`} disabled={occupe || k === r.arrets.length - 1} onClick={() => deplacer(k, 1)} aria-label={`Descendre l'arrêt ${a.ordre}`}><ArrowDown aria-hidden size={18} /></button>
                  <button className={`bouton-discret ${btn} p-0 text-danger`} disabled={occupe} onClick={() => nouvelOrdre(ids.filter((x) => x !== a.incidentId))} aria-label={`Retirer l'arrêt ${a.ordre}`}><Trash2 aria-hidden size={18} /></button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {modifiable && (
        <div className="flex gap-2">
          <select className="champ py-2 text-sm" value={ajout} onChange={(e) => setAjout(e.target.value)} aria-label="Ajouter un arrêt">
            <option value="">Ajouter un arrêt…</option>
            {ajoutables.map((i) => <option key={i.id} value={i.id}>{i.score} · {i.description}</option>)}
          </select>
          <button className="bouton-secondaire px-3" disabled={!ajout || occupe} onClick={() => { nouvelOrdre([...ids, ajout]); setAjout(""); }} aria-label="Ajouter"><Plus aria-hidden /></button>
        </div>
      )}
      {r.nonRetenus.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-marine">Non retenus ({r.nonRetenus.length}) et pourquoi</summary>
          <ul className="mt-1 space-y-1">{r.nonRetenus.slice(0, 30).map((n) => <li key={n.incidentId}>{parId.get(n.incidentId)?.description ?? "Incident"} : <span className="text-texte-2">{n.raison}</span></li>)}</ul>
        </details>
      )}
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}
      {modifiable ? (
        <div className="grid grid-cols-2 gap-2">
          <button className="bouton-principal" disabled={occupe || r.arrets.length === 0} onClick={() => decider("valider")}><Check aria-hidden /> Valider</button>
          <button className="bouton-secondaire" disabled={occupe} onClick={() => decider("refuser")}><X aria-hidden /> Refuser</button>
        </div>
      ) : (
        <p className={`rounded-[10px] p-2 text-center font-semibold ${tournee.statut === "validee" ? "bg-[#e8f3ec] text-correct" : "bg-fond-2 text-texte-2"}`}>
          {tournee.statut === "validee" ? "Tournée validée : elle est sur le téléphone de l'agent." : "Tournée refusée."}
        </p>
      )}
    </div>
  );
}
