"use client";
// Espace mairie : le jumeau plein écran et des panneaux blancs (jumeau, décider, tournées, simulateur…).
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Layers, Scale, Route as IconeRoute, FlaskConical, History, Gauge, Network, Building2, ShieldQuestion } from "lucide-react";
import { AccesProtege } from "@/composants/AccesProtege";
import { EnTete } from "@/composants/EnTete";
import { BadgeDemo } from "@/composants/BadgeDemo";
import { FicheIncident } from "@/composants/FicheIncident";
import { useJumeau } from "@/client/useJumeau";
import { couchesParDefaut, type Couches } from "@/composants/carte/CarteJumeau";
import { PanneauJumeau, filtrer, filtresParDefaut, type Filtres } from "./PanneauJumeau";
import { FicheTroncon } from "./FicheTroncon";
import { PanneauDecider } from "./PanneauDecider";
import { PanneauTournees } from "./PanneauTournees";
import { PanneauSimulateur } from "./PanneauSimulateur";
import { PanneauHistorique } from "./PanneauHistorique";
import { PanneauImpact } from "./PanneauImpact";
import { PanneauOrganismes } from "./PanneauOrganismes";
import { PanneauVilles } from "./PanneauVilles";
import { PanneauAVerifier } from "./PanneauAVerifier";
import { CurseurTemps, useEtatALaDate } from "./CurseurTemps";
import type { Position } from "@/domaine/geo";

const CarteJumeau = dynamic(() => import("@/composants/carte/CarteJumeau").then((m) => m.CarteJumeau), { ssr: false });

export const vues = [
  { id: "jumeau", libelle: "Jumeau", icone: Layers },
  { id: "decider", libelle: "Décider", icone: Scale },
  { id: "tournees", libelle: "Tournées", icone: IconeRoute },
  { id: "simulateur", libelle: "Simulateur", icone: FlaskConical },
  { id: "historique", libelle: "Historique", icone: History },
  { id: "impact", libelle: "Impact", icone: Gauge },
  { id: "organismes", libelle: "Organismes", icone: Network },
  { id: "villes", libelle: "Villes", icone: Building2 },
  { id: "verifier", libelle: "À vérifier", icone: ShieldQuestion },
] as const;
export type Vue = (typeof vues)[number]["id"];

export function EspaceMairie() {
  return (
    <div className="flex h-svh flex-col">
      <EnTete espace="Mairie" compact />
      <AccesProtege role="mairie">{() => <Mairie />}</AccesProtege>
    </div>
  );
}

function Mairie() {
  const [vue, setVue] = useState<Vue>("jumeau");
  const { incidents, sante, nouveaux, erreur, charge, rafraichir } = useJumeau();
  const [couches, setCouches] = useState<Couches>(couchesParDefaut);
  const [filtres, setFiltres] = useState<Filtres>(filtresParDefaut);
  const [incidentChoisi, setIncidentChoisi] = useState<string | null>(null);
  const [tronconChoisi, setTronconChoisi] = useState<string | null>(null);
  // Petit écran : vue 2D, plus légère. Ce composant ne s'affiche qu'au navigateur (après la vérification du code).
  const [vue3D, setVue3D] = useState(() => typeof window === "undefined" || !window.matchMedia("(max-width: 640px)").matches);
  const [trace, setTrace] = useState<{ trace: Position[]; arrets: { position: Position; ordre: number }[] } | null>(null);
  const [centre, setCentre] = useState<Position | undefined>(undefined);
  const temps = useEtatALaDate(incidents);

  // Vue choisie gardée dans l'adresse (#decider) : lien direct depuis la page /demo.
  useEffect(() => {
    const lire = () => {
      const h = window.location.hash.slice(1) as Vue;
      if (vues.some((v) => v.id === h)) setVue(h);
    };
    lire();
    window.addEventListener("hashchange", lire);
    return () => window.removeEventListener("hashchange", lire);
  }, []);
  function changerVue(v: Vue) {
    setVue(v);
    history.replaceState(null, "", `#${v}`);
    if (v !== "tournees") setTrace(null);
  }

  const affiches = useMemo(() => {
    const base = temps.actif ? temps.incidents : incidents;
    return filtrer(base, filtres, vue === "historique");
  }, [incidents, filtres, temps.actif, temps.incidents, vue]);
  const couchesEffectives = vue === "historique" ? { ...couches, historique: true, incidents: false, sante: true } : couches;

  function choisirIncident(id: string) {
    setTronconChoisi(null);
    setIncidentChoisi(id);
    const i = incidents.find((x) => x.id === id);
    if (i) setCentre(i.position);
  }

  const panneau = () => {
    if (incidentChoisi) return <FicheIncident key={incidentChoisi} id={incidentChoisi} onFermer={() => setIncidentChoisi(null)} onChange={rafraichir} />;
    if (tronconChoisi) return <FicheTroncon id={tronconChoisi} sante={sante[tronconChoisi] ?? null} incidents={incidents.filter((i) => i.tronconId === tronconChoisi)} onFermer={() => setTronconChoisi(null)} onIncident={choisirIncident} />;
    switch (vue) {
      case "jumeau":
        return <PanneauJumeau incidents={incidents} affiches={affiches} couches={couches} setCouches={setCouches} filtres={filtres} setFiltres={setFiltres} vue3D={vue3D} setVue3D={setVue3D} onIncident={choisirIncident} />;
      case "decider":
        return <PanneauDecider incidents={incidents} onIncident={choisirIncident} onTrace={setTrace} />;
      case "tournees":
        return <PanneauTournees incidents={incidents} onIncident={choisirIncident} onTrace={setTrace} />;
      case "simulateur":
        return <PanneauSimulateur />;
      case "historique":
        return <PanneauHistorique incidents={incidents} onIncident={choisirIncident} />;
      case "impact":
        return <PanneauImpact incidents={incidents} />;
      case "organismes":
        return <PanneauOrganismes />;
      case "villes":
        return <PanneauVilles />;
      case "verifier":
        return <PanneauAVerifier incidents={incidents} onIncident={choisirIncident} onChange={rafraichir} />;
    }
  };

  return (
    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <nav aria-label="Sections de l'espace mairie" className="flex shrink-0 gap-1 overflow-x-auto border-b border-bordure bg-white px-2 py-1.5 [scrollbar-width:none] [mask-image:linear-gradient(to_right,#000_82%,transparent)] lg:w-44 lg:[mask-image:none] lg:flex-col lg:border-r lg:border-b-0 lg:py-3">
        {vues.map(({ id, libelle, icone: Icone }) => (
          <button
            key={id}
            onClick={(e) => { e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); setIncidentChoisi(null); setTronconChoisi(null); changerVue(id); }}
            className={`flex shrink-0 items-center gap-2 rounded-[25px] px-3 py-2 text-sm font-semibold transition-colors ${vue === id ? "bg-marine text-white" : "text-marine hover:bg-marine-pale"}`}
            aria-current={vue === id ? "page" : undefined}
          >
            <Icone aria-hidden size={18} />
            {libelle}
          </button>
        ))}
        <div className="hidden pt-4 lg:block"><BadgeDemo /></div>
      </nav>
      <section aria-label="Panneau" className="order-2 max-h-[45svh] min-h-0 shrink-0 overflow-y-auto border-bordure bg-white lg:order-none lg:max-h-none lg:w-[420px] lg:border-r">
        {erreur && <p role="alert" className="m-3 rounded-[10px] bg-[#fdf3ea] p-3 text-sm text-[#7a3f06]">Connexion au serveur perdue : {erreur}. Nouvel essai automatique.</p>}
        {!charge && !erreur && <p className="p-4 text-texte-2">Chargement des incidents…</p>}
        {charge && panneau()}
      </section>
      <div className="relative order-1 min-h-[55svh] flex-1 lg:order-none lg:min-h-0">
        <CarteJumeau
          incidents={affiches}
          sante={temps.actif ? temps.sante : sante}
          couches={couchesEffectives}
          selection={incidentChoisi}
          nouveaux={nouveaux}
          trace={trace?.trace}
          arretsTournee={trace?.arrets}
          vue3D={vue3D}
          centre={centre}
          onIncident={choisirIncident}
          onTroncon={(id) => { setIncidentChoisi(null); setTronconChoisi(id); }}
        />
        <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-wrap items-start gap-2 lg:hidden"><BadgeDemo className="pointer-events-auto" /></div>
        {(vue === "jumeau" || vue === "historique") && <CurseurTemps temps={temps} />}
      </div>
    </main>
  );
}
