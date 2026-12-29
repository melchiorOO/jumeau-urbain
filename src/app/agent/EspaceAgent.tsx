"use client";
// Espace agent, pensé pour un téléphone tenu à une main : ma tournée, autour de moi, carte.
import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { ListOrdered, LocateFixed, Map as IconeCarte, Footprints, Square, Navigation } from "lucide-react";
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

const CarteJumeau = dynamic(() => import("@/composants/carte/CarteJumeau").then((m) => m.CarteJumeau), { ssr: false });
const CLE_SERVICE = "ju_service_agent";

type Onglet = "tournee" | "autour" | "carte";

export function EspaceAgent() {
  return (
    <div className="flex min-h-svh flex-col">
      <EnTete espace="Agent municipal" compact />
      <AccesProtege role="agent">{() => <Agent />}</AccesProtege>
    </div>
  );
}

function Agent() {
  const [onglet, setOnglet] = useState<Onglet>("tournee");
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

  return (
    <main className="flex flex-1 flex-col">
      <nav aria-label="Sections" className="sticky top-0 z-20 grid grid-cols-3 gap-1 border-b border-bordure bg-white p-1">
        {([["tournee", "Ma tournée", ListOrdered], ["autour", "Autour de moi", LocateFixed], ["carte", "Carte", IconeCarte]] as const).map(([id, libelle, Icone]) => (
          <button key={id} onClick={() => setOnglet(id)} aria-current={onglet === id ? "page" : undefined} className={`flex flex-col items-center gap-0.5 rounded-[12px] py-2 text-sm font-semibold ${onglet === id ? "bg-marine text-white" : "text-marine"}`}>
            <Icone aria-hidden size={22} />
            {libelle}
          </button>
        ))}
      </nav>

      <div className="flex flex-wrap items-center gap-2 border-b border-bordure bg-fond-2 px-3 py-3">
        <BadgeDemo />
        <select className="champ min-h-14 w-auto flex-1 py-2 text-base font-semibold" value={service} onChange={(e) => changerService(e.target.value)} aria-label="Mon service">
          <option value="tous">Tous les services</option>
          {categories.map((c) => <option key={c.code} value={c.code}>{c.court}</option>)}
        </select>
        {pos.mode === "arret" ? (
          <>
            <button className="bouton-secondaire min-h-14 flex-1 px-4 py-2" onClick={pos.activerGps}><Navigation aria-hidden size={20} /> Ma position</button>
            <button className="bouton-secondaire min-h-14 flex-1 px-4 py-2" onClick={simuler} disabled={!charge}><Footprints aria-hidden size={20} /> Simuler un trajet</button>
          </>
        ) : (
          <button className="bouton-secondaire min-h-14 flex-1 px-4 py-2" onClick={pos.arreter}>
            <Square aria-hidden size={14} /> {pos.mode === "simulation" ? `Arrêter la simulation (${Math.round(pos.progression * 100)} %)` : "Arrêter le suivi"}
          </button>
        )}
      </div>
      <BandeauFileAttente onEnvoye={rafraichir} />
      {pos.erreur && <p role="alert" className="bg-[#fdf3ea] px-3 py-2 text-sm text-[#7a3f06]">{pos.erreur}</p>}
      {erreur && <p role="alert" className="bg-[#fdf3ea] px-3 py-2 text-sm text-[#7a3f06]">Réseau perdu : {erreur}. Les actions reprendront quand il reviendra.</p>}

      {!charge ? (
        <p className="p-4 text-texte-2">Chargement…</p>
      ) : onglet === "tournee" ? (
        <MaTournee tournee={tournee} incidents={incidents} service={service} onIncident={setChoisi} onChange={(t) => { setTournee(t); rafraichir(); }} />
      ) : onglet === "autour" ? (
        <AutourDeMoi incidents={visibles} position={pos.etat?.position ?? null} onIncident={setChoisi} />
      ) : (
        <div className="relative h-[calc(100svh-13rem)] min-h-[360px]">
          <CarteJumeau incidents={visibles} sante={{}} couches={{ ...couchesParDefaut, pics: false, sante: false, passages: true }} selection={choisi} nouveaux={nouveaux} trace={trace} arretsTournee={arrets} position={pos.etat?.position} centre={pos.etat?.position} vue3D={false} onIncident={setChoisi} />
        </div>
      )}

      {choisi && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-white" role="dialog" aria-label="Fiche incident">
          <FicheIncident key={choisi} id={choisi} grand onFermer={() => setChoisi(null)} onChange={() => { rafraichir(); chargerTournee().catch(() => undefined); }} />
        </div>
      )}
      {!choisi && <ToujoursLa incidents={incidents} etat={pos.etat} session={session} onPause={pos.mettreEnPause} onChange={rafraichir} />}
    </main>
  );
}
