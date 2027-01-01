"use client";
// Espace mairie : le jumeau plein écran et des panneaux blancs (ce matin, demandes, tournées, à refaire…).
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { BadgeCheck, History, Inbox, ListOrdered, Repeat2, Route as IconeRoute } from "lucide-react";
import { AccesProtege } from "@/composants/AccesProtege";
import { EnTete } from "@/composants/EnTete";
import { BadgeDemo } from "@/composants/BadgeDemo";
import { FicheIncident } from "@/composants/fiche/FicheIncident";
import { useJumeau } from "@/client/useJumeau";
import type { Couches } from "@/composants/carte/CarteJumeau";
import { PanneauAgents } from "./PanneauAgents";
import { PanneauMatin } from "./PanneauMatin";
import { PanneauDemandes } from "./PanneauDemandes";
import { PanneauRefaire } from "./PanneauRefaire";
import { PanneauPreuves } from "./PanneauPreuves";
import { CommandesCarte } from "./CommandesCarte";
import { filtrer, type Filtre } from "./filtres";
import { FicheTroncon } from "./FicheTroncon";
import { PanneauTournees } from "./PanneauTournees";
import { PanneauHistorique } from "./PanneauHistorique";
import type { Position } from "@/domaine/geo";
import { estOuvert } from "@/domaine/statuts";

const CarteJumeau = dynamic(() => import("@/composants/carte/CarteJumeau").then((m) => m.CarteJumeau), { ssr: false });

export interface Trace { trace: Position[]; ids: string[]; arrets: { position: Position; ordre: number }[]; depot?: Position }

// La liste du matin d'abord, l'historique toujours en dernier.
export const vues = [
  { id: "matin", libelle: "Ce matin", icone: ListOrdered },
  { id: "demandes", libelle: "Demandes", icone: Inbox },
  { id: "tournees", libelle: "Tournées", icone: IconeRoute },
  { id: "refaire", libelle: "À refaire", icone: Repeat2 },
  { id: "preuves", libelle: "Preuves", icone: BadgeCheck },
  { id: "historique", libelle: "Historique", icone: History },
] as const;
const rien: Couches = { sante: false, incidents: false, chaleur: false, pics: false, equipements: false, zones: false, passages: false, historique: false };
const couchesJumeau: Couches = { ...rien, incidents: true, chaleur: true, sante: true };
const couchesApercu: Couches = { ...rien, incidents: true };
const couchesHistorique: Couches = { ...rien, historique: true, sante: true };

export type Vue = (typeof vues)[number]["id"] | "agents"; // les agents s'ouvrent depuis « Tournées »

export function EspaceMairie() {
  return (
    <div className="flex h-svh flex-col">
      <EnTete espace="Mairie" compact lien="/mairie" />
      <AccesProtege role="mairie">{() => <Mairie />}</AccesProtege>
    </div>
  );
}

function Mairie() {
  const [vue, setVue] = useState<Vue>("matin");
  const { incidents, sante, nouveaux, erreur, charge, rafraichir } = useJumeau();
  const [filtre, setFiltre] = useState<Filtre>("ouverts");
  const [incidentChoisi, setIncidentChoisi] = useState<string | null>(null);
  const [tronconChoisi, setTronconChoisi] = useState<string | null>(null);
  // Petit écran : vue 2D, plus légère. Ce composant ne s'affiche qu'au navigateur (après la vérification du code).
  const [vue3D, setVue3D] = useState(() => typeof window === "undefined" || !window.matchMedia("(max-width: 640px)").matches);
  const [trace, setTrace] = useState<Trace | null>(null);
  const [centre, setCentre] = useState<Position | undefined>(undefined);
  const dangers = useMemo(() => incidents.filter((i) => i.gravite >= 5 && estOuvert(i.statut)).length, [incidents]);

  // Vue choisie gardée dans l'adresse (#tournees) : lien direct depuis la page /demo.
  useEffect(() => {
    const lire = () => {
      const h = window.location.hash.slice(1) as Vue;
      if (vues.some((v) => v.id === h) || h === "agents") setVue(h);
    };
    lire();
    window.addEventListener("hashchange", lire);
    return () => window.removeEventListener("hashchange", lire);
  }, []);
  function changerVue(v: Vue) {
    setVue(v);
    history.replaceState(null, "", `#${v}`);
    setTrace(null);
  }

  // Liste du matin ou aperçu d'une tournée : seuls ses arrêts restent sur la carte.
  const apercu = (vue === "matin" || vue === "tournees") && trace && trace.ids.length > 0 ? trace : null;
  const affiches = useMemo(() => {
    if (apercu) return incidents.filter((i) => apercu.ids.includes(i.id));
    if (vue === "historique" || vue === "refaire") return incidents.filter((i) => i.statut === "resolu");
    return filtrer(incidents, vue === "demandes" ? filtre : "ouverts");
  }, [incidents, filtre, vue, apercu]);
  // « Tous » montre aussi les incidents réparés, en petits points verts.
  const couches = useMemo<Couches>(() => (apercu ? couchesApercu : vue === "historique" || vue === "refaire" ? couchesHistorique : { ...couchesJumeau, historique: vue === "demandes" && filtre === "tous" }), [apercu, vue, filtre]);
  const cadrage = useMemo(() => (apercu ? apercu.arrets.map((a) => a.position) : null), [apercu]);

  function choisirIncident(id: string) {
    setTronconChoisi(null);
    setIncidentChoisi(id);
    const i = incidents.find((x) => x.id === id);
    if (i) setCentre(i.position);
  }

  // Agents et preuves : pas de carte (elle reste chargée, cachée, pour revenir sans attendre).
  const sansCarte = (vue === "agents" || vue === "preuves") && !incidentChoisi && !tronconChoisi;

  const actif = (id: Vue) => vue === id || (id === "tournees" && vue === "agents");

  const panneau = () => {
    if (incidentChoisi) return <FicheIncident key={incidentChoisi} id={incidentChoisi} onFermer={() => setIncidentChoisi(null)} onChange={rafraichir} />;
    if (tronconChoisi) return <FicheTroncon id={tronconChoisi} sante={sante[tronconChoisi] ?? null} incidents={incidents.filter((i) => i.tronconId === tronconChoisi)} onFermer={() => setTronconChoisi(null)} onIncident={choisirIncident} />;
    switch (vue) {
      case "matin":
        return <PanneauMatin incidents={incidents} onIncident={choisirIncident} onTrace={setTrace} onVue={changerVue} />;
      case "demandes":
        return <PanneauDemandes incidents={incidents} onIncident={choisirIncident} onChange={rafraichir} />;
      case "tournees":
        return <PanneauTournees incidents={incidents} onIncident={choisirIncident} onTrace={setTrace} onAgents={() => changerVue("agents")} />;
      case "agents":
        return <PanneauAgents onRetour={() => changerVue("tournees")} />;
      case "refaire":
        return <PanneauRefaire onIncident={choisirIncident} />;
      case "preuves":
        return <PanneauPreuves />;
      case "historique":
        return <PanneauHistorique incidents={incidents} onIncident={choisirIncident} />;
    }
  };

  return (
    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <nav aria-label="Sections de l'espace mairie" className="z-20 flex shrink-0 justify-center gap-1 bg-dock p-1.5 lg:w-[84px] lg:flex-col lg:justify-start lg:gap-2 lg:px-2 lg:py-4">
        {vues.map(({ id, libelle, icone: Icone }) => (
          <button
            key={id}
            onClick={() => { setIncidentChoisi(null); setTronconChoisi(null); changerVue(id); }}
            className={`appui flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[12px] py-1.5 text-[10px] font-semibold lg:flex-none lg:px-1 lg:text-[11px] lg:py-2.5 ${actif(id) ? "bg-white/12 text-white" : "text-white/60 hover:bg-white/6 hover:text-white"}`}
            aria-current={actif(id) ? "page" : undefined}
          >
            <span className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-300 ${actif(id) ? "bg-corail text-marine-fonce" : ""}`}>
              <Icone aria-hidden size={19} />
              {id === "matin" && dangers > 0 && (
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
        <CommandesCarte vue3D={vue3D} onVue3D={setVue3D} {...(vue === "demandes" && { filtre, onFiltre: setFiltre })} />
      </div>
    </main>
  );
}
