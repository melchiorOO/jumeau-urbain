"use client";
// Espace agent (téléphone et iPad) : la carte en plein écran, un menu fixe en bas, un volet qui monte.
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Square, Navigation } from "lucide-react";
import { AccesProtege } from "@/composants/AccesProtege";
import { EnTete } from "@/composants/EnTete";
import { BadgeDemo } from "@/composants/BadgeDemo";
import { FicheIncident } from "@/composants/fiche/FicheIncident";
import { BandeauFileAttente } from "@/composants/BandeauFileAttente";
import { useJumeau } from "@/client/useJumeau";
import { usePosition } from "@/client/usePosition";
import { appeler } from "@/client/api";
import { idNavigateur } from "@/client/navigateur";
import { couchesParDefaut } from "@/composants/carte/CarteJumeau";
import { useAgentCourant, useServiceCommence } from "@/client/agent";
import { estOuvert } from "@/domaine/statuts";
import { distanceM, type Position } from "@/domaine/geo";
import type { Tournee } from "@/composants/EditeurTournee";
import { MaTournee } from "./MaTournee";
import { DebutService } from "./DebutService";
import { ToujoursLa } from "./ToujoursLa";
import { AlaMain } from "./AlaMain";
import { ModeConduite } from "./conduite/ModeConduite";
import { DockAgent } from "./DockAgent";
import { VoletAgent } from "./VoletAgent";

const CarteJumeau = dynamic(() => import("@/composants/carte/CarteJumeau").then((m) => m.CarteJumeau), { ssr: false });
const RAYON_SUR_PLACE_M = 60;

type Volet = "tournee" | "main" | null;

export function EspaceAgent() {
  return (
    <div className="flex h-svh flex-col overflow-hidden">
      <AccesProtege role="agent">{() => <Service />}</AccesProtege>
    </div>
  );
}

/** Au lancement : une page vierge et « Start My Shift ». Le glissement ouvre toute l'application. */
function Service() {
  const { commence, commencer } = useServiceCommence();
  if (!commence) return <DebutService onCommencer={commencer} />;
  return (
    <>
      <EnTete espace="Agent municipal" compact lien="/agent" />
      <Agent />
    </>
  );
}

function Agent() {
  const [volet, setVolet] = useState<Volet>(null);
  const [conduite, setConduite] = useState<"gps" | "simulation" | null>(null);
  const { incidents, nouveaux, erreur, charge, rafraichir } = useJumeau();
  const pos = usePosition();
  const [choisi, setChoisi] = useState<string | null>(null);
  const [tournee, setTournee] = useState<Tournee | null>(null);
  const { agents, agentId, nom, verrouille, choisir: choisirAgent } = useAgentCourant();
  const [arrives, setArrives] = useState<ReadonlySet<string>>(new Set());
  const [session] = useState(() => (typeof window === "undefined" ? "agent" : `agent-${idNavigateur().slice(0, 8)}`));

  const chargerTournee = useCallback(async () => {
    if (agentId) setTournee(await appeler<Tournee | null>(`/api/tournee-du-jour?agent=${encodeURIComponent(agentId)}`));
  }, [agentId]);
  useEffect(() => {
    const t = setTimeout(() => chargerTournee().catch(() => setTournee(null)), 0);
    return () => clearTimeout(t);
  }, [chargerTournee]);

  // La fiche d'un arrêt de la tournée ne s'ouvre qu'une fois sur place ; les autres incidents s'ouvrent librement.
  const aFaire = new Set(tournee?.statut === "validee" ? tournee.actuelle.arrets.map((a) => a.incidentId) : []);
  const noterSurPlace = (id: string) => setArrives((s) => new Set(s).add(id));
  const position = pos.etat?.position;
  function ouvrir(id: string) {
    const i = incidents.find((x) => x.id === id);
    const proche = !!i && !!position && distanceM(position, i.position) <= RAYON_SUR_PLACE_M;
    if (i && estOuvert(i.statut) && aFaire.has(id) && !arrives.has(id) && !proche) return setVolet("tournee");
    setChoisi(id);
  }

  const parId = new Map(incidents.map((i) => [i.id, i.position]));
  // Trajet simulé : la tournée validée, sinon un passage par les incidents ouverts les plus prioritaires.
  function simuler() {
    if (tournee && tournee.actuelle.trace.length > 1) {
      // On part près du premier arrêt : le trajet depuis le dépôt n'apporte rien à la démonstration.
      const premier = tournee.actuelle.arrets[0] ? parId.get(tournee.actuelle.arrets[0].incidentId) : undefined;
      const tr = tournee.actuelle.trace;
      let k = 0;
      if (premier) tr.forEach((p, j) => { if (distanceM(p, premier) < distanceM(tr[k], premier)) k = j; });
      const depuisPremier = tr.slice(Math.max(0, k - 3));
      if (depuisPremier.length >= 2) return pos.simuler(depuisPremier);
      // Repli : d'arrêt en arrêt, dans l'ordre de la tournée.
      const parArrets = tournee.actuelle.arrets.map((a) => parId.get(a.incidentId)).filter((x): x is Position => !!x);
      if (parArrets.length >= 2) return pos.simuler(parArrets);
    }
    const ouverts = incidents.filter((i) => estOuvert(i.statut)).sort((a, b) => b.score - a.score).slice(0, 6);
    pos.simuler(ouverts.map((i) => i.position));
  }

  const trace = tournee?.actuelle.trace;
  const arrets = tournee?.actuelle.arrets.map((a) => ({ position: parId.get(a.incidentId) as Position, ordre: a.ordre })).filter((a) => a.position);

  const centreVille: Position = incidents[0]?.position ?? [5.4474, 43.5297];
  const titres: Record<Exclude<Volet, null>, string> = { tournee: "Ma tournée", main: "À la main" };

  return (
    <main className="relative min-h-0 flex-1">
      <div className="absolute inset-0">
        <CarteJumeau incidents={incidents} sante={{}} couches={{ ...couchesParDefaut, pics: false, sante: false, passages: true }} selection={choisi} nouveaux={nouveaux} trace={trace} arretsTournee={arrets} position={pos.etat?.position} centre={pos.etat?.position} vue3D={false} onIncident={ouvrir} />
      </div>

      {/* Barre flottante du haut : qui je suis, position, état du réseau. */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col gap-2 md:left-auto md:w-[380px]">
        <div className="verre pointer-events-auto flex items-center gap-2 rounded-[28px] p-1.5">
          {verrouille ? (
            <span className="flex min-h-12 flex-1 items-center px-2 text-base font-semibold text-marine" aria-label="Je suis">{nom ?? "Mon espace"}</span>
          ) : (
            <select className="champ min-h-12 flex-1 border-0 bg-transparent py-2 text-base font-semibold" value={agentId ?? ""} onChange={(e) => choisirAgent(e.target.value)} aria-label="Je suis">
              {agents.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}
            </select>
          )}
          {pos.mode === "arret" ? (
            <button className="flex h-12 shrink-0 items-center gap-1.5 rounded-full bg-marine px-4 font-semibold text-white" onClick={pos.activerGps}><Navigation aria-hidden size={18} /> Ma position</button>
          ) : (
            <button className="flex h-12 shrink-0 items-center gap-1.5 rounded-full bg-marine px-4 font-semibold text-white" onClick={pos.arreter}>
              <Square aria-hidden size={13} /> {pos.mode === "simulation" ? `Arrêter (${Math.round(pos.progression * 100)} %)` : "Arrêter le suivi"}
            </button>
          )}
        </div>
        <BadgeDemo className="pointer-events-auto self-start shadow-legere" />
        <div className="pointer-events-auto overflow-hidden rounded-[12px] shadow-moyenne empty:hidden">
          <BandeauFileAttente onEnvoye={rafraichir} />
          {pos.erreur && <p role="alert" className="bg-[#fff6e8] px-3 py-2 text-sm text-[#7a3f06]">{pos.erreur}</p>}
          {erreur && <p role="alert" className="bg-[#fff6e8] px-3 py-2 text-sm text-[#7a3f06]">Réseau perdu : {erreur}. Les actions reprendront quand il reviendra.</p>}
        </div>
      </div>

      {volet && charge && (
        <VoletAgent key={volet} libelle={titres[volet]} onFermer={() => setVolet(null)}>
            {volet === "tournee" && (
              <MaTournee tournee={tournee} incidents={incidents} agentId={agentId} surPlace={arrives} onSurPlace={noterSurPlace} onIncident={setChoisi}
                onChange={(t) => { setTournee(t); rafraichir(); }} onDemarrer={(source) => { pos.arreter(); setConduite(source); }} />
            )}
            {volet === "main" && <AlaMain incidents={incidents} agentId={agentId} position={position ?? null} centre={centreVille} onIncident={ouvrir} onCree={(t) => { setTournee(t); setVolet("tournee"); rafraichir(); }} />}
        </VoletAgent>
      )}
      {!charge && <p className="verre absolute top-24 left-1/2 z-20 -translate-x-1/2 rounded-full px-4 py-2">Chargement…</p>}

      <DockAgent
        actif={volet === null ? "carte" : volet}
        tourneePrete={tournee?.statut === "validee" && volet !== "tournee"}
        onOnglet={(o) => setVolet(o === "carte" || volet === o ? null : o)}
        onPrendreTournee={() => setVolet("tournee")}
        onAlaMain={() => setVolet("main")}
        onSimuler={pos.mode === "simulation" ? pos.arreter : simuler}
      />

      {choisi && (
        <div className="monte fixed inset-0 z-[60] overflow-y-auto bg-white md:inset-y-3 md:right-3 md:left-auto md:w-[460px] md:rounded-[28px] md:shadow-forte" role="dialog" aria-label="Fiche incident">
          <FicheIncident key={choisi} id={choisi} grand onFermer={() => setChoisi(null)} onChange={() => { rafraichir(); chargerTournee().catch(() => undefined); }} />
        </div>
      )}
      {conduite && tournee && <ModeConduite tournee={tournee} incidents={incidents} session={session} source={conduite} onQuitter={() => setConduite(null)} onSurPlace={noterSurPlace} onIncident={setChoisi} onChange={() => { rafraichir(); chargerTournee().catch(() => undefined); }} />}
      {!choisi && !conduite && <ToujoursLa incidents={incidents} etat={pos.etat} session={session} onPause={pos.mettreEnPause} onChange={rafraichir} />}
    </main>
  );
}
