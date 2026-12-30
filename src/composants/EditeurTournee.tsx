"use client";
// Tournée proposée : le nombre d'arrêts et leurs titres, rien d'autre. L'humain déplace, retire, ajoute, puis valide.
import { useEffect, useMemo, useState } from "react";
import { ArrowUp, ArrowDown, Trash2, Plus, Check, X, AlertTriangle } from "lucide-react";
import { appeler } from "@/client/api";
import type { ResultatTournee } from "@/domaine/tournee";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { Position } from "@/domaine/geo";
import { couleurGravite } from "@/client/couleurs";
import { iconeDe } from "@/composants/icones-categories";

export interface Tournee {
  id: string;
  equipe: string;
  agentId: string | null;
  jour: string;
  statut: string;
  creeLe: string;
  actuelle: ResultatTournee;
  proposition: ResultatTournee;
  depot: Position;
}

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
  const btn = grand ? "h-11 w-11" : "h-9 w-9";

  return (
    <div className="space-y-4">
      <p className="flex items-baseline justify-between gap-3 rounded-[18px] bg-dock px-4 py-3 text-white">
        <span className="font-semibold">{tournee.equipe}</span>
        <span><strong className="chiffres text-3xl">{r.arrets.length}</strong> arrêt{r.arrets.length > 1 ? "s" : ""}</span>
      </p>

      {r.alertesAstreinte.length > 0 && (
        <div className="rounded-[18px] border border-danger/20 bg-[#fdecea] p-3 text-sm">
          <p className="flex items-center gap-1.5 font-bold text-danger"><AlertTriangle aria-hidden size={16} /> Hors tournée, astreinte alertée (simulée)</p>
          <ul className="mt-0.5">{r.alertesAstreinte.map((a) => <li key={a.incidentId}>{parId.get(a.incidentId)?.description ?? a.incidentId}</li>)}</ul>
        </div>
      )}
      {r.arrets.length === 0 && <p className="text-lg">Aucun arrêt : tout est fait ou déjà distribué.</p>}

      <ol className="space-y-2">
        {r.arrets.map((a, k) => {
          const i = parId.get(a.incidentId);
          const Icone = iconeDe(i?.categorie ?? "autre");
          const nom = i?.titre ?? i?.description ?? "Incident";
          return (
            <li key={a.incidentId} className="flex items-center gap-3 rounded-[18px] bg-fond-2 p-2.5">
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white" style={{ background: couleurGravite(i?.gravite ?? 2) }}>
                <Icone aria-hidden size={19} strokeWidth={2.2} />
                <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-marine px-1 text-[11px] font-bold text-white ring-2 ring-white">{a.ordre}</span>
              </span>
              {onIncident ? (
                <button className={`min-w-0 flex-1 text-left leading-snug font-semibold hover:underline ${grand ? "text-lg" : ""}`} onClick={() => onIncident(a.incidentId)}>{nom}</button>
              ) : (
                <span className={`min-w-0 flex-1 leading-snug font-semibold ${grand ? "text-lg" : ""}`}>{nom}</span>
              )}
              {modifiable && (
                <span className="flex shrink-0">
                  <button className={`bouton-discret ${btn} p-0`} disabled={occupe || k === 0} onClick={() => deplacer(k, -1)} aria-label={`Monter l'arrêt ${a.ordre}`}><ArrowUp aria-hidden size={18} /></button>
                  <button className={`bouton-discret ${btn} p-0`} disabled={occupe || k === r.arrets.length - 1} onClick={() => deplacer(k, 1)} aria-label={`Descendre l'arrêt ${a.ordre}`}><ArrowDown aria-hidden size={18} /></button>
                  <button className={`bouton-discret ${btn} p-0 text-danger`} disabled={occupe} onClick={() => nouvelOrdre(ids.filter((x) => x !== a.incidentId))} aria-label={`Retirer l'arrêt ${a.ordre}`}><Trash2 aria-hidden size={18} /></button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {modifiable && (
        <div className="flex gap-2">
          <select className="champ py-2 text-sm" value={ajout} onChange={(e) => setAjout(e.target.value)} aria-label="Ajouter un arrêt">
            <option value="">Ajouter un arrêt…</option>
            {ajoutables.map((i) => <option key={i.id} value={i.id}>{i.description}</option>)}
          </select>
          <button className="bouton-secondaire px-3" disabled={!ajout || occupe} onClick={() => { nouvelOrdre([...ids, ajout]); setAjout(""); }} aria-label="Ajouter"><Plus aria-hidden /></button>
        </div>
      )}
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}
      {modifiable ? (
        <div className="sticky -bottom-4 z-20 -mx-4 grid grid-cols-[1.4fr_1fr] gap-2 border-t border-bordure bg-white/90 px-4 py-3 backdrop-blur">
          <button className="bouton-principal" disabled={occupe || r.arrets.length === 0} onClick={() => decider("valider")}><Check aria-hidden /> Valider</button>
          <button className="bouton-secondaire" disabled={occupe} onClick={() => decider("refuser")}><X aria-hidden /> Refuser</button>
        </div>
      ) : (
        <p className={`rounded-[12px] p-3 font-semibold ${tournee.statut === "validee" ? "bg-[#e6f6ec] text-correct" : "bg-fond-2 text-texte-2"}`}>
          {tournee.statut === "validee" ? "Tournée validée : elle est sur le téléphone de l'agent." : tournee.statut === "terminee" ? "Tournée terminée." : "Tournée refusée."}
        </p>
      )}
    </div>
  );
}
