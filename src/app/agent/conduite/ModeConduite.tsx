"use client";
// Mode navigation de l'agent : carte vue du véhicule, consigne du prochain virage, arrivée aux arrêts,
// et une question à chaque incident croisé sur la route.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, ArrowUpLeft, ArrowUpRight, CornerUpLeft, CornerUpRight, Undo2, Flag, Pause, Play, X, MapPin, FileText, Check, ChevronRight, LocateFixed } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Tournee } from "@/composants/EditeurTournee";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { Position } from "@/domaine/geo";
import { abscissesArrets, arriveA, consigne, distanceDite, etatNavigation, itineraire, manoeuvres, projeter, type Manoeuvre, type TypeManoeuvre } from "@/domaine/navigation";
import { missionDe } from "@/domaine/types-incident";
import { estOuvert } from "@/domaine/statuts";
import { terminerTournee, validerTache } from "@/client/tournee";
import { toast } from "sonner";
import { appeler } from "@/client/api";
import { reglagesRecalcul } from "@/config/reglages";
import { envoyerOuGarder } from "@/client/file-attente";
import { lireDemandes, noterDemande } from "@/client/questions-passage";
import { useConduite, ACCELERATION_SIMULATION } from "./useConduite";
import { CarteConduite } from "./CarteConduite";
import { CarteQuestion } from "../CarteQuestion";
import { OuvrirDans } from "./OuvrirDans";
import { chargerNomsDeRues } from "./nomsDeRues";
import { ChiffreAnime } from "@/composants/mouvement/ChiffreAnime";

const fleches: Record<TypeManoeuvre, LucideIcon> = {
  depart: ArrowUp, "tout-droit": ArrowUp, "legere-gauche": ArrowUpLeft, "legere-droite": ArrowUpRight, gauche: CornerUpLeft, droite: CornerUpRight, "demi-tour": Undo2, arrivee: Flag,
};
const ECART_ROUTE_M = 30; // un incident à moins de 30 m de l'itinéraire est « sur la route »
const ALERTE_AVANT_M = 150; // la question apparaît 150 m avant
const DUREE_QUESTION_MS = 10_000;

interface Props {
  tournee: Tournee;
  incidents: IncidentVueAgent[];
  session: string;
  source: "simulation" | "gps";
  onQuitter: () => void;
  onSurPlace: (id: string) => void;
  onIncident: (id: string) => void;
  onChange: () => void;
}

export function ModeConduite(p: Props) {
  // Après une sortie du tracé : le nouveau chemin, qui ne passe que par les arrêts à partir de `premier`.
  const [detour, setDetour] = useState<{ trace: Position[]; premier: number } | null>(null);
  // Une tâche cochée recharge la tournée : la clé évite de tout redessiner si le tracé n'a pas changé.
  const cleTrace = JSON.stringify(detour?.trace ?? p.tournee.actuelle.trace);
  const it = useMemo(() => itineraire(JSON.parse(cleTrace) as Position[]), [cleTrace]);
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
  const premier = detour?.premier ?? 0;
  const arretsS = useMemo(() => [...positionsArrets.slice(0, premier).map(() => 0), ...abscissesArrets(it, positionsArrets.slice(premier))], [it, positionsArrets, premier]);
  const [arretsFaits, setArretsFaits] = useState(0);
  const [occupe, setOccupe] = useState(false);
  const objectif = arretsFaits < arretsS.length ? arretsS[arretsFaits] : null;
  const { etat, pause, reprendre, recommencer } = useConduite(it, objectif, p.source);
  const nav = etatNavigation(it, liste, arretsS, etat.s, etat.ecartM, arretsFaits);
  const [suivre, setSuivre] = useState(true);

  // Hors du tracé pour de bon (plusieurs positions de suite) : nouveau chemin vers les arrêts qui restent.
  const recalcul = useRef({ enCours: false, dernier: 0 });
  const [sansReseau, setSansReseau] = useState(false);
  useEffect(() => {
    const r = recalcul.current;
    if (p.source !== "gps" || etat.horsTrace < reglagesRecalcul.positionsHorsTrace || r.enCours) return;
    if (arriveA(objectif ?? it.longueur, etat.s, etat.ecartM)) return; // garé à un arrêt : l'agent marche, il n'est pas perdu
    if (Date.now() - r.dernier < reglagesRecalcul.delaiEntreRecalculsS * 1000) return;
    r.enCours = true;
    r.dernier = Date.now();
    appeler<{ trace: Position[] }>("/api/itineraire", { method: "POST", json: { tourneeId: p.tournee.id, position: etat.position, restants: arrets.slice(arretsFaits).map((a) => a.incidentId), cap: etat.capMarche ?? undefined } })
      .then(({ trace }) => {
        setDetour({ trace, premier: arretsFaits });
        setSansReseau(false);
        recommencer();
      })
      .catch(() => setSansReseau(true))
      .finally(() => {
        r.enCours = false;
      });
  }, [etat.horsTrace, etat.position, etat.capMarche, etat.s, etat.ecartM, objectif, it.longueur, p.source, p.tournee.id, arrets, arretsFaits, recommencer]);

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
    try {
      await envoyerOuGarder("/api/passages", "POST", { incidentId: i.id, reponse, position: etat.position, vitesseKmh: etat.vitesseKmh, sessionAgent: p.session, conduite: true }, `${i.description} : ${reponse === "oui" ? "toujours là" : "plus là"}`);
      p.onChange();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  // Arrivée à un arrêt : en simulation le véhicule s'y arrête ; en GPS, à moins de 25 m sur le tracé.
  const arretIci = objectif !== null && (p.source === "simulation" ? etat.enPause && objectif - etat.s < 1 : arriveA(objectif, etat.s, etat.ecartM)) ? arrets[arretsFaits] : null;
  const fini = objectif === null && arriveA(it.longueur, etat.s, etat.ecartM);
  function arretSuivant() {
    const k = arretsFaits + 1;
    setArretsFaits(k);
    reprendre(k < arretsS.length ? arretsS[k] : null);
  }

  /** Valide la tâche de l'arrêt : c'est enregistré tout de suite, même si la tournée s'arrête là. */
  async function valider(id: string) {
    setOccupe(true);
    try {
      await validerTache(p.tournee.id, id, true);
      p.onChange();
      arretSuivant();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setOccupe(false);
    }
  }
  async function terminer() {
    setOccupe(true);
    try {
      await terminerTournee(p.tournee.id);
      p.onChange();
      p.onQuitter();
    } catch (e) {
      toast.error((e as Error).message);
      setOccupe(false);
    }
  }
  const faites = arrets.filter((a) => !estOuvert(parId.get(a.incidentId)?.statut ?? "nouveau")).length;
  const restants = arrets.length - arretsFaits;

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
            <Consigne m={nav.prochaine} distanceM={nav.distanceProchaineM} hors={nav.horsItineraire} sansReseau={sansReseau} />
          )}
          {suivant && !arretIci && (
            <div className="flex items-center justify-between gap-2">
              <p className="verre flex min-w-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold">
                <MapPin aria-hidden size={15} className="shrink-0" /> <span className="truncate">Arrêt {(nav.arretSuivant ?? 0) + 1} · {suivant.titre ?? suivant.description}</span>
              </p>
              <OuvrirDans position={suivant.position} agentId={p.tournee.agentId} />
            </div>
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
          {alerte && !arretIci && <CarteQuestion key={alerte.i.id} incident={alerte.i} dureeMs={DUREE_QUESTION_MS} onRepondre={repondre} onIgnorer={() => fermerAlerte(alerte.i.id)} />}
        </div>
      </div>

      {/* Arrivée à un arrêt, ou fin de tournée : volet du bas. */}
      {arretIci && incidentArret ? (
        <section aria-labelledby="t-arrivee" className="apparait relative z-20 -mt-6 rounded-t-[28px] bg-white p-4 shadow-forte">
          <div className="flex items-start justify-between gap-2">
            <h2 id="t-arrivee" className="text-3xl leading-tight">{incidentArret.titre ?? incidentArret.description}</h2>
            <button className="-mt-1 -mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-fond-2" onClick={p.onQuitter} aria-label="Quitter la navigation"><X aria-hidden size={18} /></button>
          </div>
          <p className="mt-1 text-lg">{missionDe(incidentArret)} et prendre une photo.</p>
          <button className="bouton-secondaire mt-3 min-h-14 w-full" onClick={() => { p.onSurPlace(arretIci.incidentId); p.onIncident(arretIci.incidentId); }}><FileText aria-hidden size={20} /> Ouvrir la fiche</button>
          <div className="mt-2 grid grid-cols-[1fr_1.4fr] gap-2">
            <button className="bouton-secondaire min-h-14" onClick={arretSuivant} disabled={occupe}>{estOuvert(incidentArret.statut) ? "Pas fait" : "Continuer"} <ChevronRight aria-hidden size={20} /></button>
            <button className="bouton-principal min-h-14" onClick={() => valider(arretIci.incidentId)} disabled={occupe || !estOuvert(incidentArret.statut)}><Check aria-hidden size={20} /> {estOuvert(incidentArret.statut) ? "C'est fait" : "Fait"}</button>
          </div>
        </section>
      ) : fini ? (
        <section aria-labelledby="t-fin" className="apparait relative z-20 -mt-6 rounded-t-[28px] bg-white p-4 shadow-forte">
          <h2 id="t-fin" className="text-2xl">Tournée terminée</h2>
          <p className="mt-1 text-lg">{faites} tâche{faites > 1 ? "s" : ""} faite{faites > 1 ? "s" : ""} sur {arrets.length}.{faites < arrets.length && " Les autres restent ouvertes."}</p>
          <button className="bouton-principal mt-3 min-h-14 w-full" onClick={terminer} disabled={occupe}>Terminer ma tournée</button>
        </section>
      ) : (
        <footer className="relative z-20 -mt-6 flex items-center gap-3 rounded-t-[28px] bg-white px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-forte">
          <p className="min-w-0 flex-1 text-2xl leading-none font-bold"><ChiffreAnime valeur={restants} /> arrêt{restants > 1 ? "s" : ""}</p>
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

function Consigne({ m, distanceM, hors, sansReseau }: { m: Manoeuvre; distanceM: number; hors: boolean; sansReseau: boolean }) {
  const Fleche = fleches[m.type];
  if (hors)
    return (
      <div className="rounded-[28px] bg-attention p-4 text-white shadow-forte">
        <p className="text-xl font-bold">{sansReseau ? "Hors itinéraire" : "Nouvel itinéraire…"}</p>
        {sansReseau && <p>Recalcul impossible pour l&apos;instant : revenez sur le tracé bleu.</p>}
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
