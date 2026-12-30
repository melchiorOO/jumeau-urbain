"use client";
// Mode navigation de l'agent : carte vue du véhicule, consigne du prochain virage, arrivée aux arrêts,
// et « Toujours là ? » à chaque incident croisé sur la route.
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUp, ArrowUpLeft, ArrowUpRight, CornerUpLeft, CornerUpRight, Undo2, Flag, Pause, Play, X, MapPin, FileText, ChevronRight, LocateFixed } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Tournee } from "@/composants/EditeurTournee";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { Position } from "@/domaine/geo";
import { abscissesArrets, consigne, distanceDite, etatNavigation, itineraire, manoeuvres, projeter, type Manoeuvre, type TypeManoeuvre } from "@/domaine/navigation";
import { reglagesTournee } from "@/config/reglages";
import { envoyerOuGarder } from "@/client/file-attente";
import { lireDemandes, noterDemande } from "@/client/questions-passage";
import { heureDite } from "@/client/dates";
import { useConduite, ACCELERATION_SIMULATION } from "./useConduite";
import { CarteConduite } from "./CarteConduite";
import { AlerteEnRoute } from "./AlerteEnRoute";
import { chargerNomsDeRues } from "./nomsDeRues";
import { ChiffreAnime } from "@/composants/mouvement/ChiffreAnime";

const fleches: Record<TypeManoeuvre, LucideIcon> = {
  depart: ArrowUp, "tout-droit": ArrowUp, "legere-gauche": ArrowUpLeft, "legere-droite": ArrowUpRight, gauche: CornerUpLeft, droite: CornerUpRight, "demi-tour": Undo2, arrivee: Flag,
};
const ECART_ROUTE_M = 30; // un incident à moins de 30 m de l'itinéraire est « sur la route »
const ALERTE_AVANT_M = 150; // la question apparaît 150 m avant
const ARRIVEE_M = 25;

interface Props {
  tournee: Tournee;
  incidents: IncidentVueAgent[];
  session: string;
  source: "simulation" | "gps";
  onQuitter: () => void;
  onIncident: (id: string) => void;
  onChange: () => void;
}

export function ModeConduite(p: Props) {
  const it = useMemo(() => itineraire(p.tournee.actuelle.trace), [p.tournee]);
  const [noms, setNoms] = useState<((x: Position) => string | null) | null>(null);
  useEffect(() => {
    let annule = false;
    chargerNomsDeRues(it.trace).then((f) => !annule && setNoms(() => f)).catch(() => undefined);
    return () => {
      annule = true;
    };
  }, [it]);
  const liste = useMemo(() => manoeuvres(it, noms ?? undefined), [it, noms]);

  const parId = useMemo(() => new Map(p.incidents.map((i) => [i.id, i])), [p.incidents]);
  const arrets = p.tournee.actuelle.arrets;
  const positionsArrets = useMemo(() => arrets.map((a) => parId.get(a.incidentId)?.position).filter((x): x is Position => !!x), [arrets, parId]);
  const arretsS = useMemo(() => abscissesArrets(it, positionsArrets), [it, positionsArrets]);
  const [arretsFaits, setArretsFaits] = useState(0);
  const objectif = arretsFaits < arretsS.length ? arretsS[arretsFaits] : null;
  const { etat, pause, reprendre } = useConduite(it, objectif, p.source);
  const nav = etatNavigation(it, liste, arretsS, etat.s, etat.ecartM, arretsFaits);
  const [suivre, setSuivre] = useState(true);

  // Incidents ouverts le long de la route (hors arrêts de la tournée), avec leur place sur l'itinéraire.
  const surLaRoute = useMemo(() => {
    const arretsIds = new Set(arrets.map((a) => a.incidentId));
    return p.incidents
      .filter((i) => !arretsIds.has(i.id) && i.statut !== "resolu" && i.statut !== "rejete" && i.gravite < 5)
      .map((i) => ({ i, ...projeter(it, i.position) }))
      .filter((x) => x.ecartM <= ECART_ROUTE_M);
  }, [p.incidents, arrets, it]);

  // Question en cours : le premier incident devant le véhicule, pas encore demandé.
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setMaintenant(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const [demandes, setDemandes] = useState<Record<string, string>>(lireDemandes);
  const [vus, setVus] = useState<Set<string>>(() => new Set());
  const [merci, setMerci] = useState<string | null>(null);
  const alerte = useMemo(() => {
    return surLaRoute
      .filter(({ i, s }) => !vus.has(i.id) && s - etat.s <= ALERTE_AVANT_M && s - etat.s > -40 && (!demandes[i.id] || maintenant - new Date(demandes[i.id]).getTime() > 24 * 3_600_000))
      .sort((a, b) => a.s - b.s)[0] ?? null;
  }, [surLaRoute, vus, demandes, etat.s, maintenant]);

  const fermerAlerte = useCallback((id: string) => setVus((v) => new Set(v).add(id)), []);
  async function repondre(reponse: "oui" | "non") {
    if (!alerte) return;
    const { i } = alerte;
    fermerAlerte(i.id);
    setDemandes((d) => noterDemande(d, i.id));
    setMerci(reponse === "oui" ? "Merci : toujours là, c'est noté." : "Merci : noté « plus là ».");
    setTimeout(() => setMerci(null), 2500);
    try {
      await envoyerOuGarder("/api/passages", "POST", { incidentId: i.id, reponse, position: etat.position, vitesseKmh: etat.vitesseKmh, sessionAgent: p.session, conduite: true }, `« Toujours là ? » : ${reponse}`);
      p.onChange();
    } catch (e) {
      setMerci((e as Error).message);
    }
  }

  // Arrivée à un arrêt : en simulation le véhicule s'y arrête ; en GPS, à moins de 25 m.
  const arretIci = objectif !== null && (p.source === "simulation" ? etat.enPause && objectif - etat.s < 1 : objectif - etat.s < ARRIVEE_M) ? arrets[arretsFaits] : null;
  const fini = objectif === null && nav.restantM < ARRIVEE_M;
  function arretSuivant() {
    const k = arretsFaits + 1;
    setArretsFaits(k);
    reprendre(k < arretsS.length ? arretsS[k] : null);
  }

  // Heure d'arrivée : route restante à la vitesse moyenne, plus le temps sur place des arrêts restants.
  const minutesRestantes = nav.restantM / ((reglagesTournee.vitesseMoyenneKmh * 1000) / 60) + arrets.slice(arretsFaits).reduce((t, a) => t + a.dureeInterventionMin, 0);
  const arrivee = new Date(maintenant + minutesRestantes * 60_000);

  const incidentArret = arretIci ? parId.get(arretIci.incidentId) : null;
  const suivant = nav.arretSuivant !== null ? parId.get(arrets[nav.arretSuivant]?.incidentId) : null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white" role="dialog" aria-label="Navigation de la tournée">
      <div className="relative min-h-0 flex-1" onPointerDown={() => setSuivre(false)}>
        <CarteConduite it={it} s={etat.s} cap={etat.cap} position={etat.position} arrets={positionsArrets} arretsFaits={arretsFaits} incidents={surLaRoute.map(({ i }) => ({ id: i.id, position: i.position, categorie: i.categorie, gravite: i.gravite }))} suivre={suivre} />

        {/* Consigne du prochain virage. */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-10 mx-auto max-w-[560px] space-y-2">
          {arretIci ? (
            <div className="flex items-center gap-4 rounded-[28px] bg-correct p-4 text-white shadow-forte" aria-live="polite">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[18px] bg-white/15"><Flag aria-hidden size={36} strokeWidth={2.4} /></span>
              <p className="text-2xl leading-tight font-bold">Arrêt {arretsFaits + 1} : vous êtes arrivé</p>
            </div>
          ) : (
            <Consigne m={nav.prochaine} distanceM={nav.distanceProchaineM} hors={nav.horsItineraire} />
          )}
          {suivant && !arretIci && (
            <p className="verre flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold">
              <MapPin aria-hidden size={15} /> Arrêt {(nav.arretSuivant ?? 0) + 1} · {suivant.titre ?? suivant.description} · {distanceDite(nav.distanceArretM ?? 0)}
            </p>
          )}
          {etat.erreurGps && <p role="alert" className="rounded-[12px] bg-[#fff6e8] px-3 py-2 text-sm text-[#7a3f06]">{etat.erreurGps}</p>}
        </div>

        {/* Vitesse et recentrage. */}
        <div className="absolute bottom-10 left-3 z-10 flex items-end gap-2">
          <span className="flex h-16 w-16 flex-col items-center justify-center rounded-full border-4 border-white bg-white shadow-moyenne" aria-label={`Vitesse ${etat.vitesseKmh} km/h`}>
            <span className="chiffres text-2xl leading-none font-bold">{etat.vitesseKmh}</span>
            <span className="text-[10px] font-semibold text-texte-2">km/h</span>
          </span>
          {p.source === "simulation" && <span className="etiquette mb-1 bg-white text-texte-2 shadow-legere">Simulé ×{ACCELERATION_SIMULATION}</span>}
        </div>
        {!suivre && (
          <button className="bouton absolute right-3 bottom-10 z-10 bg-white text-marine shadow-moyenne" onClick={() => setSuivre(true)}><LocateFixed aria-hidden size={18} /> Recentrer</button>
        )}

        {/* Pop-up façon Waze, au-dessus de la barre du bas. */}
        <div className="absolute inset-x-3 bottom-10 z-20 mx-auto max-w-[480px] space-y-2">
          {merci && <p role="status" className="apparait w-fit rounded-full bg-dock px-4 py-2 font-semibold text-white shadow-moyenne">{merci}</p>}
          {alerte && !arretIci && <AlerteEnRoute key={alerte.i.id} incident={alerte.i} distanceM={Math.max(0, alerte.s - etat.s)} onRepondre={repondre} onIgnorer={() => fermerAlerte(alerte.i.id)} />}
        </div>
      </div>

      {/* Arrivée à un arrêt, ou fin de tournée : volet du bas. */}
      {arretIci && incidentArret ? (
        <section aria-labelledby="t-arrivee" className="apparait relative z-20 -mt-6 rounded-t-[28px] bg-white p-4 shadow-forte">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-correct">Vous êtes arrivé · arrêt {arretsFaits + 1} sur {arrets.length}</p>
            <button className="-mt-1 -mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fond-2" onClick={p.onQuitter} aria-label="Quitter la navigation"><X aria-hidden size={18} /></button>
          </div>
          <h2 id="t-arrivee" className="mt-0.5 text-2xl leading-tight">{incidentArret.titre ?? incidentArret.description}</h2>
          <p className="mt-1 line-clamp-2 text-texte-2">{arretIci.raison}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button className="bouton-secondaire min-h-14" onClick={() => p.onIncident(arretIci.incidentId)}><FileText aria-hidden size={20} /> Ouvrir la fiche</button>
            <button className="bouton-principal min-h-14" onClick={arretSuivant}>{arretsFaits + 1 < arrets.length ? "Arrêt suivant" : "Retour au dépôt"} <ChevronRight aria-hidden size={20} /></button>
          </div>
        </section>
      ) : fini ? (
        <section aria-labelledby="t-fin" className="apparait relative z-20 -mt-6 rounded-t-[28px] bg-white p-4 shadow-forte">
          <h2 id="t-fin" className="text-2xl">Tournée terminée</h2>
          <p className="text-texte-2">{arrets.length} arrêts, {distanceDite(it.longueur)} parcourus.</p>
          <button className="bouton-principal mt-3 min-h-14 w-full" onClick={p.onQuitter}>Fermer la navigation</button>
        </section>
      ) : (
        <footer className="relative z-20 -mt-6 flex items-center gap-3 rounded-t-[28px] bg-white px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-forte">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-texte-2">Arrivée prévue</p>
            <p className="text-3xl leading-none font-bold"><ChiffreAnime valeur={heureDite(arrivee)} /></p>
            <p className="chiffres mt-1 truncate text-sm text-texte-2">
              {Math.round(minutesRestantes)} min · {distanceDite(nav.restantM)} · {arrets.length - arretsFaits} arrêt{arrets.length - arretsFaits > 1 ? "s" : ""} restant{arrets.length - arretsFaits > 1 ? "s" : ""}
            </p>
          </div>
          {p.source === "simulation" && (
            <button className="flex h-14 w-14 items-center justify-center rounded-full bg-fond-2" onClick={() => (etat.enPause ? reprendre() : pause())} aria-label={etat.enPause ? "Reprendre" : "Pause"}>
              {etat.enPause ? <Play aria-hidden size={22} /> : <Pause aria-hidden size={22} />}
            </button>
          )}
          <button className="bouton min-h-14 bg-[#fdecea] px-5 text-danger" onClick={p.onQuitter}><X aria-hidden size={20} /> Quitter</button>
        </footer>
      )}
    </div>
  );
}

function Consigne({ m, distanceM, hors }: { m: Manoeuvre; distanceM: number; hors: boolean }) {
  const Fleche = fleches[m.type];
  if (hors)
    return (
      <div className="rounded-[28px] bg-attention p-4 text-white shadow-forte">
        <p className="text-xl font-bold">Hors itinéraire</p>
        <p>Revenez sur le tracé bleu pour reprendre la tournée.</p>
      </div>
    );
  return (
    <div className="flex items-center gap-4 rounded-[28px] bg-dock p-4 text-white shadow-forte" aria-live="polite">
      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[18px] bg-white/10"><Fleche aria-hidden size={40} strokeWidth={2.6} /></span>
      <div className="min-w-0">
        <p className="chiffres text-4xl leading-none font-bold">{distanceDite(distanceM)}</p>
        <p className="mt-1 truncate text-lg font-semibold text-white/90">{consigne(m)}</p>
      </div>
    </div>
  );
}
