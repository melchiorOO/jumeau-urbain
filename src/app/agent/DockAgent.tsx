"use client";
// Menu fixe du bas de l'agent : la carte, ma tournée, et un « + » central qui ouvre en arc les façons
// de commencer (tournée proposée, à la main, trajet simulé pour la démo). Idée : beUI arc-dock et le « plus → menu » de transitions.dev,
// réécrits sans bibliothèque d'animation.
import { useEffect, useRef, useState } from "react";
import { ClipboardList, Footprints, Hand, Map as IconeCarte, Plus, Route } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type OngletAgent = "carte" | "tournee";

interface Props {
  actif: OngletAgent | "main";
  /** Une tournée attend l'agent (validée, pas encore conduite) : petite pastille sur « Ma tournée ». */
  tourneePrete: boolean;
  onOnglet: (o: OngletAgent) => void;
  onPrendreTournee: () => void;
  onAlaMain: () => void;
  onSimuler: () => void;
}

export function DockAgent(p: Props) {
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef<HTMLDivElement>(null);

  // Échap ou un appui ailleurs referme l'arc.
  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => e.key === "Escape" && setOuvert(false);
    const appui = (e: PointerEvent) => racine.current && !racine.current.contains(e.target as Node) && setOuvert(false);
    window.addEventListener("keydown", touche);
    window.addEventListener("pointerdown", appui);
    return () => {
      window.removeEventListener("keydown", touche);
      window.removeEventListener("pointerdown", appui);
    };
  }, [ouvert]);

  const choisir = (action: () => void) => () => {
    setOuvert(false);
    action();
  };

  return (
    <nav aria-label="Menu agent" className="absolute inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div ref={racine} className="relative w-full max-w-[420px]">
        {/* Les actions sortent du « + » en arc, puis y rentrent par le même chemin. */}
        <div className="dock-arc" data-ouvert={ouvert || undefined} aria-hidden={!ouvert}>
          <ActionArc libelle="Prendre une tournée" icone={Route} position="gauche" onClick={choisir(p.onPrendreTournee)} visible={ouvert} />
          <ActionArc libelle="Simuler un trajet" icone={Footprints} position="haut" onClick={choisir(p.onSimuler)} visible={ouvert} />
          <ActionArc libelle="À la main" icone={Hand} position="droite" onClick={choisir(p.onAlaMain)} visible={ouvert} />
        </div>

        <div className="flex items-center justify-between rounded-[28px] bg-dock px-2 py-2 shadow-forte">
          <Onglet libelle="Carte" icone={IconeCarte} actif={p.actif === "carte"} onClick={() => p.onOnglet("carte")} />
          <button
            className="appui relative -my-5 flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-corail text-marine-fonce ring-4 ring-dock"
            onClick={() => setOuvert((o) => !o)}
            aria-label="Commencer : prendre une tournée ou à la main"
            aria-expanded={ouvert}
          >
            <Plus aria-hidden size={30} strokeWidth={2.6} className="dock-plus" data-ouvert={ouvert || undefined} />
          </button>
          <Onglet libelle="Ma tournée" icone={ClipboardList} actif={p.actif === "tournee"} onClick={() => p.onOnglet("tournee")} pastille={p.tourneePrete} />
        </div>
      </div>
    </nav>
  );
}

function Onglet({ libelle, icone: Icone, actif, onClick, pastille }: {
  libelle: string; icone: LucideIcon; actif: boolean; onClick: () => void; pastille?: boolean;
}) {
  return (
    <button
      className={`appui relative flex h-14 flex-1 items-center justify-center rounded-[18px] ${actif ? "text-white" : "text-white/55 hover:text-white"}`}
      onClick={onClick}
      aria-label={libelle}
      title={libelle}
      aria-current={actif ? "page" : undefined}
    >
      <span className="relative">
        <Icone aria-hidden size={24} strokeWidth={actif ? 2.4 : 2} className={actif ? "text-corail" : ""} />
        {pastille && <span aria-hidden className="pastille absolute -top-1 -right-1.5 h-2.5 w-2.5 rounded-full bg-corail ring-2 ring-dock" />}
      </span>
      {/* Repère de l'onglet actif : un point qui gonfle sous l'icône. */}
      <span aria-hidden className={`absolute bottom-1.5 h-1 w-1 rounded-full bg-corail transition-[scale,opacity] duration-300 ease-[var(--courbe-rebond)] ${actif ? "scale-100 opacity-100" : "scale-0 opacity-0"}`} />
    </button>
  );
}

function ActionArc({ libelle, icone: Icone, position, onClick, visible }: { libelle: string; icone: LucideIcon; position: "gauche" | "haut" | "droite"; onClick: () => void; visible: boolean }) {
  return (
    <button className="dock-action appui" data-position={position} onClick={onClick} tabIndex={visible ? 0 : -1} aria-label={libelle}>
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-marine shadow-forte"><Icone aria-hidden size={24} /></span>
      <span className="rounded-full bg-dock px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white shadow-moyenne">{libelle}</span>
    </button>
  );
}
