"use client";
// Curseur de temps sur les 6 derniers mois : la carte se recompose à la date choisie à partir du journal.
// À droite, une zone séparée « estimation » pour la projection à 7 et 30 jours.
import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, Clock } from "lucide-react";
import { appeler } from "@/client/api";
import { etatsALaDate, santeTroncon, type Evenement, type SanteTroncon } from "@/domaine/jumeau";
import { estimerAggravation } from "@/domaine/tendances";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { Statut } from "@/domaine/statuts";
import { libellesStatut } from "@/domaine/statuts";

const JOUR = 86_400_000;
const PASSE_JOURS = 182;

interface EvBrut { i: string; t: string; d: string; s: string; g: number; n: number | null }

export function useEtatALaDate(incidents: IncidentVueAgent[]) {
  const [decalage, setDecalage] = useState(0); // jours par rapport à aujourd'hui (négatif : passé, positif : projection)
  const [evenements, setEvenements] = useState<Evenement[] | null>(null);
  const [lectureDemandee, setLecture] = useState(false);
  const lecture = lectureDemandee && decalage < 0; // la lecture s'arrête d'elle-même à aujourd'hui
  const [maintenant] = useState(() => Date.now());
  const actif = decalage !== 0;

  useEffect(() => {
    if (!actif || evenements) return;
    appeler<EvBrut[]>("/api/evenements").then((ev) => setEvenements(ev.map((e) => ({ incidentId: e.i, type: e.t, date: e.d, statut: e.s as Statut, gravite: e.g, nbSignalements: e.n ?? undefined }))));
  }, [actif, evenements]);

  // Lecture automatique : du début à aujourd'hui, une semaine par demi-seconde.
  const minuteur = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (!lecture) return;
    minuteur.current = setInterval(() => setDecalage((d) => Math.min(0, d + 7)), 500);
    return () => clearInterval(minuteur.current!);
  }, [lecture]);

  const resultat = useMemo(() => {
    if (!actif || !evenements) return { incidents: [] as IncidentVueAgent[], sante: {} as Record<string, SanteTroncon>, projection: null as null | { aggravations: number; arrivees: number } };
    if (decalage > 0) {
      // Projection : les incidents ouverts restent ; ceux qui s'aggravent prennent la gravité estimée.
      const parIncident = new Map<string, { date: string; gravite: number }[]>();
      for (const e of evenements) if (["signale", "aggrave", "confirme"].includes(e.type)) parIncident.set(e.incidentId, [...(parIncident.get(e.incidentId) ?? []), { date: e.date, gravite: e.gravite }]);
      let aggravations = 0;
      const futurs = incidents
        .filter((i) => i.statut !== "resolu" && i.statut !== "rejete")
        .map((i) => {
          const est = estimerAggravation(parIncident.get(i.id) ?? [], new Date(maintenant));
          if (est.assez && est.penteParJour > 0) {
            const g = Math.min(5, Math.round(i.gravite + est.penteParJour * decalage));
            if (g > i.gravite) aggravations++;
            return { ...i, gravite: g };
          }
          return i;
        });
      const debut = maintenant - PASSE_JOURS * JOUR;
      const arriveesPasse = evenements.filter((e) => e.type === "signale" && new Date(e.date).getTime() >= debut).length;
      return { incidents: futurs, sante: santeDe(futurs, new Date(maintenant)), projection: { aggravations, arrivees: Math.round((arriveesPasse / PASSE_JOURS) * decalage) } };
    }
    const date = new Date(maintenant + decalage * JOUR);
    const etats = etatsALaDate(evenements, date);
    const passe = incidents.filter((i) => etats.has(i.id)).map((i) => {
      const e = etats.get(i.id)!;
      return { ...i, statut: e.statut, gravite: e.gravite, nbSignalements: e.nbSignalements, libelleStatut: libellesStatut[e.statut] ?? e.statut, aReverifier: false, resoluLe: e.statut === "resolu" ? i.resoluLe : null };
    });
    return { incidents: passe, sante: santeDe(passe, date), projection: null };
  }, [actif, evenements, decalage, incidents, maintenant]);

  return { maintenant, actif, decalage, setDecalage, lecture, setLecture, charge: !!evenements || !actif, ...resultat };
}

function santeDe(liste: IncidentVueAgent[], date: Date): Record<string, SanteTroncon> {
  const g = new Map<string, IncidentVueAgent[]>();
  for (const i of liste) if (i.tronconId) g.set(i.tronconId, [...(g.get(i.tronconId) ?? []), i]);
  const res: Record<string, SanteTroncon> = {};
  for (const [id, l] of g) res[id] = santeTroncon(l.map((i) => ({ statut: i.statut, gravite: i.gravite, categorie: i.categorie, resoluLe: i.resoluLe })), 0, date);
  return res;
}

export function CurseurTemps({ temps }: { temps: ReturnType<typeof useEtatALaDate> }) {
  const date = new Date(temps.maintenant + temps.decalage * JOUR);
  const projection = temps.decalage > 0;
  return (
    <div className="absolute inset-x-2 bottom-8 rounded-[12px] border border-bordure bg-white/95 p-2 sm:p-3 shadow-legere lg:inset-x-auto lg:left-4 lg:w-[min(640px,calc(100%-2rem))]">
      <div className="mb-1 flex items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-1 font-semibold">
          <Clock aria-hidden size={16} />
          {temps.decalage === 0 ? "Aujourd'hui" : projection ? `Estimation à ${temps.decalage} jours` : date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
          {temps.actif && !temps.charge && " · chargement…"}
        </span>
        <span className="flex gap-1">
          <button className="bouton-discret px-2 py-1 text-xs" onClick={() => { if (temps.decalage >= 0) temps.setDecalage(-PASSE_JOURS); temps.setLecture(!temps.lecture); }} aria-label={temps.lecture ? "Pause" : "Lecture automatique des 6 mois"}>
            {temps.lecture ? <Pause aria-hidden size={16} /> : <Play aria-hidden size={16} />} {temps.lecture ? "Pause" : "Lecture"}
          </button>
          {temps.decalage !== 0 && <button className="bouton-discret px-2 py-1 text-xs" onClick={() => { temps.setLecture(false); temps.setDecalage(0); }}>Revenir à aujourd&apos;hui</button>}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="range"
          className="h-2 flex-[6] accent-marine"
          min={-PASSE_JOURS}
          max={0}
          step={1}
          value={Math.min(0, temps.decalage)}
          onChange={(e) => { temps.setLecture(false); temps.setDecalage(Number(e.target.value)); }}
          aria-label="Date affichée sur les 6 derniers mois"
        />
        <div className="flex flex-[1.4] items-center gap-1 rounded-[12px] border border-dashed border-attention px-1 py-0.5" title="Projection : estimation, pas une prévision certaine">
          {[7, 30].map((j) => (
            <button key={j} className={`flex-1 rounded-[12px] px-1 py-0.5 text-xs font-semibold whitespace-nowrap ${temps.decalage === j ? "bg-attention text-white" : "text-[#7a3f06] hover:bg-[#fdf3ea]"}`} onClick={() => { temps.setLecture(false); temps.setDecalage(j); }}>
              +{j} j
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1 flex justify-between text-xs text-texte-2"><span className="hidden sm:inline">il y a 6 mois</span><span className="hidden sm:inline">aujourd&apos;hui</span><span className="sm:hidden">6 derniers mois</span><span className="font-semibold text-[#7a3f06]">estimation</span></div>
      {temps.projection && (
        <p className="mt-1 rounded bg-[#fdf3ea] p-1.5 text-xs text-[#7a3f06]">
          Estimation : {temps.projection.aggravations} incident(s) devraient s&apos;aggraver ; environ {temps.projection.arrivees} nouveaux signalements attendus (moyenne des 6 derniers mois). Les nouveaux incidents ne sont pas placés sur la carte.
        </p>
      )}
    </div>
  );
}
