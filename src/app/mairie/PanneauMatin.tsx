"use client";
// Ce matin : quoi réparer d'abord, dans quel ordre, et pourquoi. L'accueil de la mairie.
import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Inbox, Send } from "lucide-react";
import { appeler } from "@/client/api";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { ETAT, couleurGravite } from "@/client/couleurs";
import { iconeDe } from "@/composants/icones-categories";
import { ChiffreAnime } from "@/composants/mouvement/ChiffreAnime";
import { estOuvert } from "@/domaine/statuts";
import type { AilleursMatin, ListeDuMatin, Motif } from "@/serveur/matin";
import type { Trace } from "./EspaceMairie";

const motifs: Record<Motif, [string, string]> = {
  danger: ["Danger", "bg-[#fdecea] text-danger"],
  priorite: ["À planifier", "bg-[#fff6e8] text-[#7a3f06]"],
  ensuite: ["Ensuite", "bg-corail-pale text-marine"],
  verifier: ["À vérifier", "bg-fond-2 text-texte"],
};

export function PanneauMatin({ incidents, onIncident, onTrace, onVue }: { incidents: IncidentVueAgent[]; onIncident: (id: string) => void; onTrace: (t: Trace | null) => void; onVue: (v: "demandes" | "tournees") => void }) {
  const [liste, setListe] = useState<ListeDuMatin | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  // Recalculée quand un incident arrive, change de priorité ou se termine.
  const empreinte = incidents.map((i) => `${i.id}${i.statut}${i.gravite}${i.nbSignalements}`).join();
  useEffect(() => {
    let actif = true;
    appeler<ListeDuMatin>("/api/liste-du-matin")
      .then((l) => { if (actif) { setListe(l); setErreur(null); } })
      .catch((e) => { if (actif) setErreur(e.message); });
    return () => { actif = false; };
  }, [empreinte]);

  const parId = new Map(incidents.map((i) => [i.id, i]));
  useEffect(() => {
    if (!liste) return;
    const positions = new Map(incidents.map((i) => [i.id, i.position]));
    onTrace({
      trace: liste.trace,
      ids: [...liste.astreinte, ...liste.ailleurs.map((a) => a.incidentId), ...liste.lignes.map((l) => l.incidentId)],
      arrets: liste.lignes.flatMap((l) => { const position = positions.get(l.incidentId); return position ? [{ position, ordre: l.ordre }] : []; }),
      depot: liste.depot,
    });
    // Le tracé suit la liste calculée, pas chaque rafraîchissement des incidents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liste]);

  const estDanger = (a: AilleursMatin) => (parId.get(a.incidentId)?.gravite ?? 0) >= 4;
  const dangersAilleurs = liste?.ailleurs.filter(estDanger) ?? [];
  const autresAilleurs = liste?.ailleurs.filter((a) => !estDanger(a)) ?? [];
  const ouverts = incidents.filter((i) => estOuvert(i.statut));
  const demandes = ouverts.reduce((s, i) => s + i.nbSignalements, 0);
  return (
    <div className="space-y-5 p-4">
      <div>
        <h1 className="text-2xl">Ce matin</h1>
        <p className="text-texte-2">Quoi réparer d&apos;abord, dans quel ordre, et pourquoi.</p>
      </div>
      <dl className="grid grid-cols-3 gap-2">
        <Chiffre valeur={demandes} libelle="Demandes" />
        <Chiffre valeur={ouverts.length} libelle="Problèmes" />
        <Chiffre valeur={ouverts.filter((i) => i.gravite >= 4).length} libelle="Dangers" couleur={ETAT.danger} />
      </dl>
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}
      {!liste && !erreur && <p className="text-texte-2">Calcul de la liste…</p>}
      {liste && liste.astreinte.length > 0 && (
        <section aria-labelledby="t-astreinte" className="rounded-[18px] border border-danger/20 bg-[#fdecea] p-3">
          <h2 id="t-astreinte" className="flex items-center gap-2 text-base text-danger"><AlertTriangle aria-hidden size={18} /> Danger immédiat, sans attendre</h2>
          <ul>{liste.astreinte.map((id) => <li key={id}><button className="min-h-11 text-left font-semibold hover:underline" onClick={() => onIncident(id)}>{parId.get(id)?.description ?? "Incident"}</button></li>)}</ul>
          <p className="text-sm">Hors tournée. L&apos;alerte à l&apos;astreinte est simulée.</p>
        </section>
      )}
      {dangersAilleurs.length > 0 && (
        <section aria-labelledby="t-ailleurs">
          <h2 id="t-ailleurs" className="flex items-center gap-2 text-base"><Send aria-hidden size={18} className="text-marine" /> Danger, mais pas pour vos agents</h2>
          <Ailleurs liste={dangersAilleurs} parId={parId} onIncident={onIncident} />
        </section>
      )}
      {liste && liste.lignes.length === 0 && <p>{liste.dejaConfies ? "Tout est déjà confié aux agents." : "Rien à réparer ce matin."}</p>}
      {liste && liste.lignes.length > 0 && (
        <>
          <ol className="space-y-2" aria-label="Liste du matin">
            {liste.lignes.map((l) => {
              const i = parId.get(l.incidentId);
              const Icone = iconeDe(i?.categorie ?? "autre");
              const [mot, classe] = motifs[l.motif];
              return (
                <li key={l.incidentId}>
                  <button className="appui flex w-full items-start gap-3 rounded-[18px] bg-fond-2 p-3 text-left hover:bg-marine-pale" onClick={() => onIncident(l.incidentId)}>
                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white" style={{ background: couleurGravite(i?.gravite ?? 2) }}>
                      <Icone aria-hidden size={19} strokeWidth={2.2} />
                      <span className="chiffres absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-marine px-1 text-[11px] font-bold text-white ring-2 ring-white">{l.ordre}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2"><span className="leading-snug font-semibold">{i?.titre ?? i?.description ?? "Incident"}</span><span className={`etiquette shrink-0 ${classe}`}>{mot}</span></span>
                      <span className="mt-0.5 block text-sm text-texte-2">{l.raison}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {liste.enAttente > 0 && <p className="text-sm text-texte-2">{liste.enAttente} autre{liste.enAttente > 1 ? "s" : ""} problème{liste.enAttente > 1 ? "s" : ""} attend{liste.enAttente > 1 ? "ent" : ""} une prochaine tournée.</p>}
          <button className="bouton-principal w-full py-4 text-lg" onClick={() => onVue("tournees")}>Répartir entre les agents <ArrowRight aria-hidden size={20} /></button>
        </>
      )}
      {autresAilleurs.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-marine">{autresAilleurs.length} pour d&apos;autres organismes</summary>
          <Ailleurs liste={autresAilleurs} parId={parId} onIncident={onIncident} />
        </details>
      )}
      {liste && liste.aClasser > 0 && <p className="text-sm text-texte-2">{liste.aClasser} à classer par vous, dans « Demandes ».</p>}
      <button className="bouton-secondaire w-full" onClick={() => onVue("demandes")}><Inbox aria-hidden size={18} /> Importer des demandes</button>
    </div>
  );
}

function Ailleurs({ liste, parId, onIncident }: { liste: AilleursMatin[]; parId: Map<string, IncidentVueAgent>; onIncident: (id: string) => void }) {
  return (
    <ul className="mt-1 space-y-2">
      {liste.map((a) => {
        const i = parId.get(a.incidentId);
        return (
          <li key={a.incidentId}>
            <button className="appui w-full rounded-[18px] bg-fond-2 p-3 text-left hover:bg-marine-pale" onClick={() => onIncident(a.incidentId)}>
              <span className="flex items-start justify-between gap-2"><span className="leading-snug font-semibold">{i?.titre ?? i?.description ?? "Incident"}</span>{(i?.gravite ?? 0) >= 4 && <span className="etiquette shrink-0 bg-[#fdecea] text-danger">Danger</span>}</span>
              <span className="mt-0.5 block text-sm text-texte-2">{a.transmis ? "Transmis (simulé)" : "À transmettre"} : {a.organisme ?? "organisme à définir"}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Chiffre({ valeur, libelle, couleur }: { valeur: number; libelle: string; couleur?: string }) {
  return (
    <div className="rounded-[18px] bg-fond-2 px-3 py-2.5">
      <dd className="text-3xl font-bold" style={{ color: couleur }}><ChiffreAnime valeur={valeur} /></dd>
      <dt className="text-sm font-semibold">{libelle}</dt>
    </div>
  );
}
