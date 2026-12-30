"use client";
// Espace agent (téléphone et iPad) : la carte en plein écran, un menu fixe en bas, un volet qui monte.
import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Square, Navigation, X } from "lucide-react";
import { AccesProtege } from "@/composants/AccesProtege";
import { EnTete } from "@/composants/EnTete";
import { BadgeDemo } from "@/composants/BadgeDemo";
import { FicheIncident } from "@/composants/FicheIncident";
import { BandeauFileAttente } from "@/composants/BandeauFileAttente";
import { useJumeau } from "@/client/useJumeau";
import { usePosition } from "@/client/usePosition";
import { appeler } from "@/client/api";
import { idNavigateur } from "@/client/navigateur";
import { couchesParDefaut } from "@/composants/carte/CarteJumeau";
import { categories } from "@/domaine/categories";
import { distanceM, type Position } from "@/domaine/geo";
import type { Tournee } from "@/composants/EditeurTournee";
import { MaTournee } from "./MaTournee";
import { AutourDeMoi } from "./AutourDeMoi";
import { ToujoursLa } from "./ToujoursLa";
import { AlaMain } from "./AlaMain";
import { ModeConduite } from "./conduite/ModeConduite";
import { DockAgent } from "./DockAgent";

const CarteJumeau = dynamic(() => import("@/composants/carte/CarteJumeau").then((m) => m.CarteJumeau), { ssr: false });
const CLE_SERVICE = "ju_service_agent";

type Volet = "tournee" | "autour" | "main" | null;

export function EspaceAgent() {
  return (
    <div className="flex h-svh flex-col overflow-hidden">
      <EnTete espace="Agent municipal" compact lien="/agent" />
      <AccesProtege role="agent">{() => <Agent />}</AccesProtege>
    </div>
  );
}

function Agent() {
  const [volet, setVolet] = useState<Volet>(null);
  const [conduite, setConduite] = useState<"gps" | "simulation" | null>(null);
  const { incidents, nouveaux, erreur, charge, rafraichir } = useJumeau();
  const pos = usePosition();
  const [choisi, setChoisi] = useState<string | null>(null);
  const [tournee, setTournee] = useState<Tournee | null>(null);
  const [service, setService] = useState<string>(() => (typeof window === "undefined" ? "tous" : localStorage.getItem(CLE_SERVICE) ?? "tous"));
  const [session] = useState(() => (typeof window === "undefined" ? "agent" : `agent-${idNavigateur().slice(0, 8)}`));

  const chargerTournee = useCallback(async () => {
    const t = await appeler<{ id: string } | null>("/api/tournee-du-jour");
    setTournee(t ? await appeler<Tournee>(`/api/tournees/${t.id}`) : null);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => chargerTournee().catch(() => setTournee(null)), 0);
    return () => clearTimeout(t);
  }, [chargerTournee]);

  function changerService(s: string) {
    setService(s);
    localStorage.setItem(CLE_SERVICE, s);
  }
  const visibles = useMemo(() => (service === "tous" ? incidents : incidents.filter((i) => i.categorie === service)), [incidents, service]);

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
    const ouverts = visibles.filter((i) => i.statut !== "resolu" && i.statut !== "rejete").sort((a, b) => b.score - a.score).slice(0, 6);
    pos.simuler(ouverts.map((i) => i.position));
  }

  const trace = tournee?.actuelle.trace;
  const arrets = tournee?.actuelle.arrets.map((a) => ({ position: parId.get(a.incidentId) as Position, ordre: a.ordre })).filter((a) => a.position);

  const centreVille: Position = incidents[0]?.position ?? [5.4474, 43.5297];
  const titres: Record<Exclude<Volet, null>, string> = { tournee: "Ma tournée", autour: "Autour de moi", main: "À la main" };

  return (
    <main className="relative min-h-0 flex-1">
      <div className="absolute inset-0">
        <CarteJumeau incidents={visibles} sante={{}} couches={{ ...couchesParDefaut, pics: false, sante: false, passages: true }} selection={choisi} nouveaux={nouveaux} trace={trace} arretsTournee={arrets} position={pos.etat?.position} centre={pos.etat?.position} vue3D={false} onIncident={setChoisi} />
      </div>

      {/* Barre flottante du haut : service, position, état du réseau. */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col gap-2 md:left-auto md:w-[380px]">
        <div className="verre pointer-events-auto flex items-center gap-2 rounded-[28px] p-1.5">
          <select className="champ min-h-12 flex-1 border-0 bg-transparent py-2 text-base font-semibold" value={service} onChange={(e) => changerService(e.target.value)} aria-label="Mon service">
            <option value="tous">Tous les services</option>
            {categories.map((c) => <option key={c.code} value={c.code}>{c.court}</option>)}
          </select>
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

      {/* Volet : monte du bas sur téléphone, flotte à gauche sur iPad et ordinateur. */}
      {volet && charge && (
        <section aria-label={titres[volet]} key={volet} className="monte absolute inset-x-2 bottom-[6.6rem] z-20 flex max-h-[64%] flex-col rounded-[28px] bg-white shadow-forte md:inset-x-auto md:top-3 md:bottom-28 md:left-3 md:max-h-none md:w-[420px]">
          <div className="flex shrink-0 items-center justify-between px-4 pt-2 pb-1">
            <span aria-hidden className="absolute top-2 left-1/2 h-1.5 w-10 -translate-x-1/2 rounded-full bg-bordure md:hidden" />
            <span />
            <button className="mt-2 flex h-11 w-11 items-center justify-center rounded-full bg-fond-2" onClick={() => setVolet(null)} aria-label="Fermer le volet"><X aria-hidden size={20} /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            {volet === "tournee" && <MaTournee tournee={tournee} incidents={incidents} service={service} onIncident={setChoisi} onChange={(t) => { setTournee(t); rafraichir(); }} onDemarrer={(source) => { pos.arreter(); setConduite(source); }} />}
            {volet === "autour" && <AutourDeMoi incidents={visibles} position={pos.etat?.position ?? null} onIncident={setChoisi} />}
            {volet === "main" && <AlaMain incidents={visibles} position={pos.etat?.position ?? null} centre={centreVille} onIncident={setChoisi} onCree={(t) => { setTournee(t); setVolet("tournee"); rafraichir(); }} />}
          </div>
        </section>
      )}
      {!charge && <p className="verre absolute top-24 left-1/2 z-20 -translate-x-1/2 rounded-full px-4 py-2">Chargement…</p>}

      <DockAgent
        actif={volet === null ? "carte" : volet}
        simulation={{ enCours: pos.mode === "simulation", progression: pos.progression, possible: charge }}
        tourneePrete={tournee?.statut === "validee" && volet !== "tournee"}
        onOnglet={(o) => setVolet(o === "carte" || volet === o ? null : o)}
        onPrendreTournee={() => setVolet("tournee")}
        onAlaMain={() => setVolet("main")}
        onSimuler={pos.mode === "simulation" ? pos.arreter : simuler}
      />

      {choisi && (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-white md:inset-y-3 md:right-3 md:left-auto md:w-[460px] md:rounded-[28px] md:shadow-forte" role="dialog" aria-label="Fiche incident">
          <FicheIncident key={choisi} id={choisi} grand onFermer={() => setChoisi(null)} onChange={() => { rafraichir(); chargerTournee().catch(() => undefined); }} />
        </div>
      )}
      {conduite && tournee && <ModeConduite tournee={tournee} incidents={incidents} session={session} source={conduite} onQuitter={() => setConduite(null)} onIncident={setChoisi} onChange={rafraichir} />}
      {!choisi && !conduite && <ToujoursLa incidents={incidents} etat={pos.etat} session={session} onPause={pos.mettreEnPause} onChange={rafraichir} />}
    </main>
  );
}
