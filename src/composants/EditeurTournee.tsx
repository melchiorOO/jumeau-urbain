"use client";
// Tournée proposée : arrêts numérotés avec leur raison. L'humain déplace, retire, ajoute, puis valide.
import { useEffect, useMemo, useState } from "react";
import { ArrowUp, ArrowDown, Trash2, Plus, Check, X, AlertTriangle, Info } from "lucide-react";
import { appeler } from "@/client/api";
import type { ResultatTournee } from "@/domaine/tournee";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { Position } from "@/domaine/geo";
import { couleurGravite, couleurScore } from "@/client/couleurs";
import { iconeDe } from "@/composants/icones-categories";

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
    ids: t.actuelle.arrets.map((a) => a.incidentId),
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
    <div className="space-y-4">
      {/* Billet de tournée : les trois chiffres d'abord, en grand. */}
      <section aria-label="Résumé de la tournée" className="relative overflow-hidden rounded-[22px] bg-dock p-4 text-white shadow-forte">
        <span aria-hidden className="pointer-events-none absolute -top-16 -right-10 h-40 w-40 rounded-full bg-corail/25 blur-3xl" />
        <p className="text-sm text-white/70">{tournee.equipe} · départ {r.arrets[0]?.arriveeEstimee ? `vers ${r.arrets[0].arriveeEstimee}` : ""}</p>
        <dl className="mt-2 grid grid-cols-3 gap-2">
          <div><dd className="chiffres text-3xl font-bold">{r.arrets.length}</dd><dt className="text-xs text-white/70">arrêts</dt></div>
          <div><dd className="chiffres text-3xl font-bold">{km(r.distanceTotaleM)}</dd><dt className="text-xs text-white/70">à parcourir</dt></div>
          <div><dd className="chiffres text-3xl font-bold">{duree(r.dureeTotaleMin)}</dd><dt className="text-xs text-white/70">au total</dt></div>
        </dl>
        {r.arrets.length > 0 && gain > 0 && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-sm"><span className="h-2 w-2 rounded-full bg-corail" /> {km(gain)} évités par rapport aux allers-retours</p>
        )}
        {(r.distanceTotaleM !== p.distanceTotaleM || r.arrets.length !== p.arrets.length) && (
          <p className="mt-2 text-xs text-white/60">Proposition d&apos;origine : {p.arrets.length} arrêts, {km(p.distanceTotaleM)}, {duree(p.dureeTotaleMin)}.</p>
        )}
      </section>

      {r.alertesAstreinte.length > 0 && (
        <div className="rounded-[18px] border border-danger/20 bg-[#fdecea] p-3 text-sm">
          <p className="flex items-center gap-1.5 font-bold text-danger"><AlertTriangle aria-hidden size={16} /> Hors tournée, astreinte alertée (simulée)</p>
          <ul className="mt-0.5">{r.alertesAstreinte.map((a) => <li key={a.incidentId}>{parId.get(a.incidentId)?.description ?? a.incidentId}</li>)}</ul>
        </div>
      )}
      {r.distancesApproximatives && (
        <p className="flex gap-2 rounded-[14px] bg-fond-2 p-2.5 text-sm text-texte-2"><Info aria-hidden size={16} className="mt-0.5 shrink-0" />Certaines distances sont estimées à vol d&apos;oiseau × 1,3.</p>
      )}
      {r.arrets.length === 0 && <p className="rounded-[14px] bg-fond-2 p-3 text-texte-2">Aucun arrêt : rien à traiter pour ces réglages.</p>}

      {/* Les arrêts en frise : heure, icône du type, raison. */}
      <ol className="relative">
        {r.arrets.map((a, k) => {
          const i = parId.get(a.incidentId);
          const Icone = iconeDe(i?.categorie ?? "autre");
          const dernier = k === r.arrets.length - 1;
          return (
            <li key={a.incidentId} className="relative grid grid-cols-[3.25rem_2.75rem_1fr] gap-x-2 pb-4">
              <span className={`chiffres pt-2 text-right font-bold ${grand ? "text-base" : "text-sm"}`}>{a.arriveeEstimee}</span>
              <span className="relative flex justify-center">
                {!dernier && <span aria-hidden className="absolute top-11 -bottom-4 w-0.5 rounded-full bg-route/30" />}
                <span className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full text-white shadow-moyenne ring-4 ring-white" style={{ background: couleurGravite(i?.gravite ?? 2) }}>
                  <Icone aria-hidden size={19} strokeWidth={2.2} />
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-marine px-1 text-[11px] font-bold text-white ring-2 ring-white">{a.ordre}</span>
                </span>
              </span>
              <div className="min-w-0 rounded-[16px] bg-fond-2/70 p-3">
                <div className="flex items-start gap-2">
                  <button className={`min-w-0 flex-1 text-left font-semibold leading-snug hover:underline ${grand ? "text-lg" : ""}`} onClick={() => onIncident?.(a.incidentId)}>
                    {i?.description ?? "Incident"}
                  </button>
                  {i && <span className="chiffres shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-bold shadow-legere" style={{ color: couleurScore(i.score) }} title="Priorité sur 100">{i.score}</span>}
                </div>
                <p className={`mt-0.5 line-clamp-2 ${grand ? "text-base text-texte" : "text-sm text-texte-2"}`}>{a.raison}</p>
                <p className="chiffres mt-1 text-xs text-texte-2">{km(a.distanceDepuisPrecedentM)} depuis l&apos;arrêt précédent · {a.dureeInterventionMin}&nbsp;min sur place</p>
                {modifiable && (
                  <div className="mt-2 flex gap-1">
                    <button className={`bouton-discret ${btn} bg-white p-0`} disabled={occupe || k === 0} onClick={() => deplacer(k, -1)} aria-label={`Monter l'arrêt ${a.ordre}`}><ArrowUp aria-hidden size={18} /></button>
                    <button className={`bouton-discret ${btn} bg-white p-0`} disabled={occupe || k === r.arrets.length - 1} onClick={() => deplacer(k, 1)} aria-label={`Descendre l'arrêt ${a.ordre}`}><ArrowDown aria-hidden size={18} /></button>
                    <button className={`bouton-discret ${btn} ml-auto bg-white p-0 text-danger`} disabled={occupe} onClick={() => nouvelOrdre(ids.filter((x) => x !== a.incidentId))} aria-label={`Retirer l'arrêt ${a.ordre}`}><Trash2 aria-hidden size={18} /></button>
                  </div>
                )}
              </div>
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
          <summary className="cursor-pointer font-semibold">Non retenus ({r.nonRetenus.length}) et pourquoi</summary>
          <ul className="mt-1 space-y-1">{r.nonRetenus.slice(0, 30).map((n) => <li key={n.incidentId}>{parId.get(n.incidentId)?.description ?? "Incident"} : <span className="text-texte-2">{n.raison}</span></li>)}</ul>
        </details>
      )}
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}
      {modifiable ? (
        <div className="sticky -bottom-4 z-20 -mx-4 grid grid-cols-[1.4fr_1fr] gap-2 border-t border-bordure bg-white/90 px-4 py-3 backdrop-blur">
          <button className="bouton-principal" disabled={occupe || r.arrets.length === 0} onClick={() => decider("valider")}><Check aria-hidden /> Valider</button>
          <button className="bouton-secondaire" disabled={occupe} onClick={() => decider("refuser")}><X aria-hidden /> Refuser</button>
        </div>
      ) : (
        <p className={`rounded-[16px] p-3 text-center font-semibold ${tournee.statut === "validee" ? "bg-[#e6f6ec] text-correct" : "bg-fond-2 text-texte-2"}`}>
          {tournee.statut === "validee" ? "Tournée validée : elle est sur le téléphone de l'agent." : "Tournée refusée."}
        </p>
      )}
    </div>
  );
}
