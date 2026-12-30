"use client";
// Historique : la carte se réduit, la liste des actions réalisées s'affiche, jour par jour.
import { heureDite, jourDit } from "@/client/dates";
import { useEffect, useMemo, useState } from "react";
import { Wrench, Hand, Send, CalendarCheck, XCircle, Pencil, RotateCcw, Eye, EyeOff, BellRing, CircleHelp, Repeat2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { appeler } from "@/client/api";
import { libellesEvenement } from "@/domaine/evenements";
import { couleurGravite } from "@/client/couleurs";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { ChiffreAnime } from "@/composants/mouvement/ChiffreAnime";
import { CalendrierChaleur, jourLocal } from "./CalendrierChaleur";

interface Action { id: number; date: string; type: string; auteur: string; incidentId: string; description: string; categorie: string; gravite: number; origine: string }
interface Prop { id: string; incidentId: string; titre: string; raison: string }

const iconesAction: Record<string, LucideIcon> = {
  repare: Wrench, peut_etre_repare: CircleHelp, pris_en_charge: Hand, transmis: Send, planifie: CalendarCheck, rejete: XCircle,
  corrige: Pencil, nouveau: RotateCcw, passage_oui: Eye, passage_non: EyeOff, passage_pas_vu: EyeOff, alerte_astreinte: BellRing,
};
const familles = [
  { id: "tout", libelle: "Tout", types: null },
  { id: "reparations", libelle: "Réparations", types: ["repare", "peut_etre_repare"] },
  { id: "prises", libelle: "Prises en charge", types: ["pris_en_charge", "planifie", "transmis"] },
  { id: "passages", libelle: "Passages", types: ["passage_oui", "passage_non", "passage_pas_vu"] },
] as const;
const auteurs: Record<string, string> = { agent: "agent", mairie: "mairie", systeme: "automatique", habitant: "habitant", ia: "IA", capteur: "capteur" };

export function PanneauHistorique({ incidents, onIncident }: { incidents: IncidentVueAgent[]; onIncident: (id: string) => void }) {
  const [actions, setActions] = useState<Action[] | null>(null);
  const [repetees, setRepetees] = useState<Prop[]>([]);
  const [famille, setFamille] = useState<(typeof familles)[number]["id"]>("tout");
  const [erreur, setErreur] = useState<string | null>(null);
  const [jour, setJour] = useState<string | null>(null);
  const [maintenant] = useState(() => new Date());
  useEffect(() => {
    appeler<Action[]>("/api/actions").then(setActions).catch((e) => setErreur(e.message));
    appeler<{ annee: Prop[] }>("/api/decisions").then((d) => setRepetees(d.annee.filter((p) => p.id.startsWith("refection")))).catch(() => setRepetees([]));
  }, []);
  const resolus = incidents.filter((i) => i.statut === "resolu").length;

  const parJour = useMemo(() => {
    const types = familles.find((f) => f.id === famille)?.types as readonly string[] | null;
    const filtrees = (actions ?? []).filter((a) => !types || types.includes(a.type));
    const liste = jour ? filtrees.filter((a) => jourLocal(new Date(a.date)) === jour) : filtrees;
    const groupes = new Map<string, Action[]>();
    for (const a of liste) {
      const j = jourDit(a.date);
      groupes.set(j, [...(groupes.get(j) ?? []), a]);
    }
    return [...groupes.entries()];
  }, [actions, famille, jour]);
  const datesFamille = useMemo(() => {
    const types = familles.find((f) => f.id === famille)?.types as readonly string[] | null;
    return (actions ?? []).filter((a) => !types || types.includes(a.type)).map((a) => a.date);
  }, [actions, famille]);

  return (
    <div className="p-4 lg:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl">Historique</h1>
          <p className="text-sm text-texte-2"><ChiffreAnime valeur={resolus} /> réparés</p>
        </div>
        <div role="radiogroup" aria-label="Type d'action" className="flex gap-1 rounded-full bg-fond-2 p-1 text-sm font-semibold">
          {familles.map((f) => (
            <button key={f.id} role="radio" aria-checked={famille === f.id} className={`rounded-full px-3 py-1.5 whitespace-nowrap transition-colors ${famille === f.id ? "bg-white text-titre shadow-legere" : "text-texte-2"}`} onClick={() => setFamille(f.id)}>{f.libelle}</button>
          ))}
        </div>
      </div>

      {actions && <CalendrierChaleur dates={datesFamille} choisi={jour} onChoix={setJour} maintenant={maintenant} />}

      {repetees.length > 0 && (
        <section aria-labelledby="t-rep" className="mt-5 rounded-[18px] border border-attention/30 bg-[#fff6e8] p-3">
          <h2 id="t-rep" className="flex items-center gap-2 text-base"><Repeat2 aria-hidden size={18} className="text-attention" /> Pannes répétées : étudier une réfection</h2>
          <ul className="mt-1 space-y-1 text-sm">
            {repetees.map((p) => (
              <li key={p.id}><button className="font-semibold hover:underline" onClick={() => onIncident(p.incidentId)}>{p.titre.replace(/^Étudier une réfection\s*:\s*/, "")}</button> <span className="text-texte-2">· {p.raison.split(/\.\s*Coûts/)[0]}</span></li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-texte-2">Coûts à renseigner : hypothèses de l&apos;équipe, à remplacer par les chiffres de la mairie.</p>
        </section>
      )}

      {erreur && <p role="alert" className="mt-4 text-danger">{erreur}</p>}
      {!actions && !erreur && <p className="mt-4 text-texte-2">Chargement…</p>}
      {actions && parJour.length === 0 && <p className="mt-4 text-texte-2">Aucune action de ce type pour l&apos;instant.</p>}
      <div className="mt-5 space-y-6">
        {parJour.map(([jour, liste]) => (
          <section key={jour} aria-label={jour}>
            <h2 className="sticky top-0 z-10 -mx-1 bg-white/90 px-1 py-1 text-sm font-semibold first-letter:uppercase text-texte-2 backdrop-blur">{jour}</h2>
            <ul className="mt-1 divide-y divide-bordure/70">
              {liste.map((a) => {
                const Icone = iconesAction[a.type] ?? CircleHelp;
                return (
                  <li key={a.id}>
                    <button className="group flex w-full items-center gap-3 rounded-[12px] px-1 py-2.5 text-left transition-colors hover:bg-fond-2" onClick={() => onIncident(a.incidentId)}>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fond-2 text-titre"><Icone aria-hidden size={17} /></span>
                      <span className="min-w-0 flex-1 truncate"><span className="font-semibold">{libellesEvenement[a.type] ?? a.type}</span> · {a.description}</span>
                      <span className="chiffres shrink-0 text-xs text-texte-2" title={`par ${auteurs[a.auteur] ?? a.auteur}${a.origine === "synthetique" ? " · démo" : ""}`}>{heureDite(a.date)}</span>
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: couleurGravite(a.gravite) }} title={`gravité ${a.gravite}`} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
