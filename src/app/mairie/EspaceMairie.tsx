"use client";
// Espace mairie : le jumeau plein écran et des panneaux blancs (jumeau, décider, tournées, simulateur…).
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Layers, LayoutList, Network, Route as IconeRoute, History } from "lucide-react";
import { AccesProtege } from "@/composants/AccesProtege";
import { EnTete } from "@/composants/EnTete";
import { BadgeDemo } from "@/composants/BadgeDemo";
import { FicheIncident } from "@/composants/fiche/FicheIncident";
import { useJumeau } from "@/client/useJumeau";
import type { Couches } from "@/composants/carte/CarteJumeau";
import { PanneauJumeau } from "./PanneauJumeau";
import { PanneauCategories } from "./PanneauCategories";
import { PanneauAgents } from "./PanneauAgents";
import { Assistant } from "./Assistant";
import { CommandesCarte } from "./CommandesCarte";
import { filtrer, type Filtre } from "./filtres";
import { FicheTroncon } from "./FicheTroncon";
import { PanneauTournees } from "./PanneauTournees";
import { PanneauDecider } from "./PanneauDecider";
import { PanneauSimulateur } from "./PanneauSimulateur";
import { PanneauImpact } from "./PanneauImpact";
import { PanneauOrganismes } from "./PanneauOrganismes";
import { PanneauVilles } from "./PanneauVilles";
import { PanneauAVerifier } from "./PanneauAVerifier";
import { PanneauHistorique } from "./PanneauHistorique";
import type { Position } from "@/domaine/geo";
import { estOuvert } from "@/domaine/statuts";

const CarteJumeau = dynamic(() => import("@/composants/carte/CarteJumeau").then((m) => m.CarteJumeau), { ssr: false });

// Cinq entrées, l'historique toujours en dernier (retours V2). Les autres panneaux restent dans le code, hors menu.
export const vues = [
  { id: "jumeau", libelle: "Jumeau", icone: Layers },
  { id: "categories", libelle: "Catégories", icone: LayoutList },
  { id: "agents", libelle: "Agents", icone: Network },
  { id: "tournees", libelle: "Tournées", icone: IconeRoute },
  { id: "historique", libelle: "Historique", icone: History },
] as const;
// Hors menu, encore ouverts par l'adresse (#impact…) pour ne rien perdre en attendant sa décision.
const vuesCachees = ["decider", "simulateur", "impact", "organismes", "villes", "verifier"] as const;
const rien: Couches = { sante: false, incidents: false, chaleur: false, pics: false, equipements: false, zones: false, passages: false, historique: false };
const couchesJumeau: Couches = { ...rien, incidents: true, chaleur: true, sante: true };
const couchesApercu: Couches = { ...rien, incidents: true };
const couchesHistorique: Couches = { ...rien, historique: true, sante: true };

export type Vue = (typeof vues)[number]["id"] | (typeof vuesCachees)[number];

export function EspaceMairie() {
  return (
    <div className="flex h-svh flex-col">
      <EnTete espace="Mairie" compact lien="/mairie" />
      <AccesProtege role="mairie">{() => <Mairie />}</AccesProtege>
    </div>
  );
}

function Mairie() {
  const [vue, setVue] = useState<Vue>("jumeau");
  const { incidents, sante, nouveaux, erreur, charge, rafraichir } = useJumeau();
  const [filtre, setFiltre] = useState<Filtre>("ouverts");
  const [incidentChoisi, setIncidentChoisi] = useState<string | null>(null);
  const [tronconChoisi, setTronconChoisi] = useState<string | null>(null);
  // Petit écran : vue 2D, plus légère. Ce composant ne s'affiche qu'au navigateur (après la vérification du code).
  const [vue3D, setVue3D] = useState(() => typeof window === "undefined" || !window.matchMedia("(max-width: 640px)").matches);
  const [trace, setTrace] = useState<{ trace: Position[]; ids: string[]; arrets: { position: Position; ordre: number }[]; depot?: Position } | null>(null);
  const [centre, setCentre] = useState<Position | undefined>(undefined);
  const dangers = useMemo(() => incidents.filter((i) => i.gravite >= 5 && estOuvert(i.statut)).length, [incidents]);

  // Vue choisie gardée dans l'adresse (#decider) : lien direct depuis la page /demo.
  useEffect(() => {
    const lire = () => {
      const h = window.location.hash.slice(1) as Vue;
      if (vues.some((v) => v.id === h) || (vuesCachees as readonly string[]).includes(h)) setVue(h);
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

  // Aperçu d'une tournée : seuls ses arrêts restent sur la carte.
  const apercu = vue === "tournees" && trace && trace.ids.length > 0 ? trace : null;
  const affiches = useMemo(() => {
    if (apercu) return incidents.filter((i) => apercu.ids.includes(i.id));
    if (vue === "historique") return incidents.filter((i) => i.statut === "resolu");
    return filtrer(incidents, vue === "jumeau" ? filtre : "ouverts");
  }, [incidents, filtre, vue, apercu]);
  // « Tous » montre aussi les incidents réparés, en petits points verts.
  const couches = useMemo<Couches>(() => (apercu ? couchesApercu : vue === "historique" ? couchesHistorique : { ...couchesJumeau, historique: vue === "jumeau" && filtre === "tous" }), [apercu, vue, filtre]);
  const cadrage = useMemo(() => (apercu ? apercu.arrets.map((a) => a.position) : null), [apercu]);

  function choisirIncident(id: string) {
    setTronconChoisi(null);
    setIncidentChoisi(id);
    const i = incidents.find((x) => x.id === id);
    if (i) setCentre(i.position);
  }

  // Onglet « Agents » : pas de carte (elle reste chargée, cachée, pour revenir sans attendre).
  const sansCarte = vue === "agents" && !incidentChoisi && !tronconChoisi;

  const panneau = () => {
    if (incidentChoisi) return <FicheIncident key={incidentChoisi} id={incidentChoisi} onFermer={() => setIncidentChoisi(null)} onChange={rafraichir} />;
    if (tronconChoisi) return <FicheTroncon id={tronconChoisi} sante={sante[tronconChoisi] ?? null} incidents={incidents.filter((i) => i.tronconId === tronconChoisi)} onFermer={() => setTronconChoisi(null)} onIncident={choisirIncident} />;
    switch (vue) {
      case "jumeau":
        return <PanneauJumeau incidents={incidents} affiches={affiches} filtre={filtre} />;
      case "categories":
        return <PanneauCategories incidents={incidents} onIncident={choisirIncident} />;
      case "agents":
        return <PanneauAgents />;
      case "tournees":
        return <PanneauTournees incidents={incidents} onIncident={choisirIncident} onTrace={setTrace} />;
      case "historique":
        return <PanneauHistorique incidents={incidents} onIncident={choisirIncident} />;
      case "decider":
        return <PanneauDecider incidents={incidents} onIncident={choisirIncident} onTrace={setTrace} />;
      case "simulateur":
        return <PanneauSimulateur />;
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
      <nav aria-label="Sections de l'espace mairie" className="z-20 flex shrink-0 justify-center gap-1 bg-dock p-1.5 lg:w-[84px] lg:flex-col lg:justify-start lg:gap-2 lg:px-2 lg:py-4">
        {vues.map(({ id, libelle, icone: Icone }) => (
          <button
            key={id}
            onClick={() => { setIncidentChoisi(null); setTronconChoisi(null); changerVue(id); }}
            className={`appui flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[12px] px-1 py-1.5 text-[11px] font-semibold lg:flex-none lg:py-2.5 ${vue === id ? "bg-white/12 text-white" : "text-white/60 hover:bg-white/6 hover:text-white"}`}
            aria-current={vue === id ? "page" : undefined}
          >
            <span className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-300 ${vue === id ? "bg-corail text-marine-fonce" : ""}`}>
              <Icone aria-hidden size={19} />
              {id === "jumeau" && dangers > 0 && (
                <span key={dangers} className="pastille absolute -top-1 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-dock" aria-label={`${dangers} danger(s) immédiat(s)`}>{dangers}</span>
              )}
            </span>
            {libelle}
          </button>
        ))}
      </nav>
      <section aria-label="Panneau" className={`order-2 min-h-0 shrink-0 overflow-y-auto border-bordure bg-white transition-[width] duration-300 ease-out lg:order-none lg:max-h-none lg:border-r ${sansCarte ? "flex-1" : vue === "historique" && !incidentChoisi ? "max-h-[62svh] lg:w-[min(760px,58vw)]" : "max-h-[45svh] lg:w-[420px]"}`}>
        {erreur && <p role="alert" className="m-3 rounded-[12px] bg-[#fdf3ea] p-3 text-sm text-[#7a3f06]">Connexion au serveur perdue : {erreur}. Nouvel essai automatique.</p>}
        {!charge && !erreur && <p className="p-4 text-texte-2">Chargement des incidents…</p>}
        {charge && <div key={incidentChoisi ?? tronconChoisi ?? vue} className="monte pb-20 lg:pb-0">{panneau()}</div>}
      </section>
      <div className={`relative order-1 flex-1 lg:order-none lg:min-h-0 ${sansCarte ? "hidden" : ""} ${vue === "historique" ? "min-h-[38svh]" : "min-h-[55svh]"}`}>
        <CarteJumeau
          incidents={affiches}
          sante={sante}
          couches={couches}
          selection={incidentChoisi}
          nouveaux={nouveaux}
          trace={trace?.trace}
          arretsTournee={trace?.arrets}
          depot={trace?.depot}
          vue3D={vue3D}
          centre={centre}
          cadrer={cadrage}
          onIncident={choisirIncident}
          onTroncon={(id) => { setIncidentChoisi(null); setTronconChoisi(id); }}
        />
        <div className="pointer-events-none absolute top-3 left-3 z-10"><BadgeDemo className="pointer-events-auto shadow-legere" /></div>
        <CommandesCarte vue3D={vue3D} onVue3D={setVue3D} {...(vue === "jumeau" && { filtre, onFiltre: setFiltre })} />
      </div>
      <Assistant onIncident={choisirIncident} />
    </main>
  );
}
