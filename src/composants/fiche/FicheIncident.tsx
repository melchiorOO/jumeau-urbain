"use client";
// Fiche incident (agent et mairie) : l'essentiel et les actions ; le reste est replié sous des titres.
import { quandDit } from "@/client/dates";
import { toast } from "sonner";
import { libellesEvenement } from "@/domaine/evenements";
import { useCallback, useEffect, useState } from "react";
import { X, Camera, CheckCircle2, Hand, Pencil, Send, AlertTriangle } from "lucide-react";
import { appeler } from "@/client/api";
import { envoyerOuGarder } from "@/client/file-attente";
import { couleurGravite, couleurScore } from "@/client/couleurs";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { SanteTroncon } from "@/domaine/jumeau";
import { lancerEclat } from "@/client/eclat";
import { CorrigerFiche } from "./CorrigerFiche";
import { EcranReparer } from "./EcranReparer";
import { Pliable } from "./Pliable";

interface Detail {
  incident: IncidentVueAgent;
  photo: string | null;
  photoReparation: string | null;
  rue: string | null;
  equipement: { nom: string | null; type: string } | null;
  lieuSensible: { nom: string; distanceM: number | null } | null;
  sante: SanteTroncon | null;
  evenements: { type: string; date: string; statut: string; gravite: number; auteur: string; commentaire: string | null }[];
  passages: { reponse: string; date: string }[];
  analyse: { fournisseur: string; simulee: boolean; erreur: string | null; categorieIa: string | null; categorieConfirmee: string | null } | null;
  historiqueLieu: { id: string; categorie: string; description: string; statut: string; creeLe: string; resoluLe: string | null; distanceM: number }[];
}



export const dateCourte = (d: string) => quandDit(d);

export function FicheIncident({ id, onFermer, onChange, grand = false }: { id: string; onFermer: () => void; onChange?: () => void; grand?: boolean }) {
  const [d, setD] = useState<Detail | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [corriger, setCorriger] = useState(false);
  const [reparer, setReparer] = useState(false);

  const charger = useCallback(() => {
    appeler<Detail>(`/api/incidents/${id}`)
      .then((x) => {
        setD(x);
        setErreur(null);
      })
      .catch((e) => setErreur(e.message));
  }, [id]);
  useEffect(() => {
    charger();
  }, [charger]);

  const confirmations: Record<string, string> = {
    prendre: "Pris en charge.",
    repare: "Marqué réparé : l'incident rejoint l'historique.",
    corriger: "Correction enregistrée.",
    transmettre: "Transmis à l'organisme (simulé).",
    confirmer_capteur: "Confirmé sur place.",
    rejeter: "Incident écarté.",
    rouvrir: "Incident rouvert.",
  };

  /** Renvoie le message d'erreur, ou null si c'est fait (ou gardé pour le retour du réseau). */
  async function agir(corps: Record<string, unknown>): Promise<string | null> {
    setOccupe(true);
    setErreur(null);
    try {
      const r = await envoyerOuGarder(`/api/incidents/${id}`, "PATCH", corps, `${String(corps.action)} sur « ${d?.incident.description ?? "incident"} »`);
      if (r.etat === "en_attente") setErreur("Pas de réseau : action gardée sur ce téléphone, elle partira toute seule au retour du réseau.");
      else {
        charger();
        toast.success(corps.action === "repare" && !corps.photoId ? "Noté « peut-être réparé » : à confirmer au prochain passage." : confirmations[String(corps.action)] ?? "Enregistré.");
      }
      onChange?.();
      return null;
    } catch (e) {
      setErreur((e as Error).message);
      return (e as Error).message;
    } finally {
      setOccupe(false);
    }
  }

  const taille = grand ? "min-h-14 px-3 text-base" : "";
  if (!d)
    return (
      <div className="p-4">
        <button className="bouton-discret float-right" onClick={onFermer} aria-label="Fermer la fiche"><X aria-hidden /></button>
        <p className="text-texte-2">{erreur ?? "Chargement de la fiche…"}</p>
      </div>
    );
  const i = d.incident;
  const ouvert = i.statut !== "resolu" && i.statut !== "rejete";
  return (
    <article className="space-y-4 p-4" aria-labelledby="fiche-titre">
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id="fiche-titre" className="text-2xl leading-snug">{i.titre ?? i.description}</h2>
          {d.rue && <p className="text-lg">{d.rue}</p>}
        </div>
        <button className="bouton-discret shrink-0" onClick={onFermer} aria-label="Fermer la fiche"><X aria-hidden /></button>
      </header>

      <div className="flex flex-wrap gap-2">
        <span className="etiquette bg-marine text-white">{i.libelleStatut}</span>
        {i.origine === "synthetique" && <span className="etiquette bg-corail-pale text-[#8a3418]">Exemple fictif (démo)</span>}
        {i.origine === "capteur" && <span className="etiquette bg-corail-pale text-[#8a3418]">Capteur</span>}
        {i.analyseSimulee && i.origine === "terrain" && <span className="etiquette bg-fond-2">Analyse simulée</span>}
      </div>

      {d.photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={d.photo} alt={`Photo : ${i.description}`} className="max-h-56 w-full rounded-[12px] bg-fond-2 object-contain" />
      )}
      {d.photoReparation && (
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={d.photoReparation} alt="Photo après réparation" className="max-h-40 w-full rounded-[12px] bg-fond-2 object-contain" />
          <figcaption className="mt-1 font-semibold">Après réparation</figcaption>
        </figure>
      )}

      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-[12px] bg-fond-2 p-3">
          <dt className="font-semibold">Gravité</dt>
          <dd className="text-2xl font-bold" style={{ color: couleurGravite(i.gravite) }}>{i.gravite}<span className="text-base font-semibold"> / 5</span></dd>
        </div>
        <div className="rounded-[12px] bg-fond-2 p-3">
          <dt className="font-semibold">Priorité</dt>
          <dd className="text-2xl font-bold" style={{ color: couleurScore(i.score) }}>{i.score}<span className="text-base font-semibold"> / 100</span></dd>
        </div>
      </dl>
      {i.gravite >= 5 && ouvert && (
        <p className="flex items-center gap-2 rounded-[12px] bg-danger p-3 font-semibold text-white"><AlertTriangle aria-hidden /> Danger immédiat : alerte envoyée à l&apos;astreinte (simulée).</p>
      )}

      {ouvert && (
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Actions">
          {i.statut !== "pris_en_charge" && (
            <button className={`bouton-principal ${taille}`} onClick={(e) => { lancerEclat(e); agir({ action: "prendre" }); }} disabled={occupe}><Hand aria-hidden size={20} /> Je m&apos;en charge</button>
          )}
          <button className={`bouton-principal ${taille}`} onClick={() => setReparer(true)} disabled={occupe}><Camera aria-hidden size={20} /> Réparer (photo)</button>
          <button className={`bouton-secondaire ${taille}`} onClick={() => setCorriger((x) => !x)} disabled={occupe} aria-expanded={corriger}><Pencil aria-hidden size={20} /> Corriger</button>
          <button className={`bouton-secondaire ${taille}`} onClick={() => agir({ action: "transmettre" })} disabled={occupe || i.statut === "transmis"}><Send aria-hidden size={20} /> Transmettre</button>
          {i.statut === "a_verifier" && i.origine === "capteur" && (
            <button className={`bouton-principal col-span-2 ${taille}`} onClick={() => agir({ action: "confirmer_capteur" })} disabled={occupe}><CheckCircle2 aria-hidden size={20} /> Confirmer le nid-de-poule</button>
          )}
          {i.statut === "a_verifier" && (
            <button className={`bouton-discret col-span-2 ${taille}`} onClick={() => agir({ action: "rejeter", raison: "Écarté après vérification" })} disabled={occupe}>Écarter (rien à faire)</button>
          )}
        </div>
      )}
      {corriger && <CorrigerFiche incident={i} occupe={occupe} onCorriger={(champs) => agir({ action: "corriger", ...champs })} onDecrit={() => { charger(); onChange?.(); }} />}
      {reparer && <EcranReparer nom={i.titre ?? i.description} onFermer={() => setReparer(false)} onRepare={async (r) => { const echec = await agir({ action: "repare", ...r }); if (echec) throw new Error(echec); setReparer(false); }} />}
      {i.statut === "resolu" && <button className="bouton-discret" onClick={() => agir({ action: "rouvrir" })} disabled={occupe}>Rouvrir (le problème est revenu)</button>}
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}

      <div>
        {!grand && (
          <Pliable titre="Pourquoi cette priorité">
            <p>{i.explication}</p>
            <p>Organisme : {i.organisme ?? "à définir"}{i.organismeAConfirmer && " (à confirmer)"}</p>
            {d.lieuSensible && <p>Lieu sensible le plus proche : {d.lieuSensible.nom}, à {d.lieuSensible.distanceM} m</p>}
            {d.analyse && <p>Analyse : {d.analyse.simulee ? "simulée (aucune IA n'a regardé la photo)" : `par ${d.analyse.fournisseur === "gemini" ? "Gemini" : "Mistral"}, sur la photo floutée`}</p>}
            {d.analyse?.erreur && <p className="text-[#7a3f06]">{d.analyse.erreur}</p>}
          </Pliable>
        )}
        {d.sante && (
          <Pliable titre="Santé de la rue">
            <p className="font-semibold">{d.sante.sante === null ? "Non observée" : `${d.sante.sante} sur 100`}</p>
            <ul>{d.sante.detail.map((x, k) => <li key={k}>{x.libelle} : {x.points > 0 ? "+" : ""}{x.points}</li>)}</ul>
            <p>Indice de l&apos;équipe, pas une mesure officielle.</p>
          </Pliable>
        )}
        <Pliable titre="Historique">
          <ol className="space-y-1">
            {d.evenements.map((e, k) => <li key={k}>{dateCourte(e.date)} : {(libellesEvenement[e.type] ?? e.type).toLowerCase()}{e.commentaire && `, « ${e.commentaire} »`}</li>)}
          </ol>
          {d.historiqueLieu.length > 0 && (
            <>
              <h4 className="pt-2 font-semibold">Au même endroit</h4>
              <ul className="space-y-1">
                {d.historiqueLieu.map((h) => <li key={h.id}>{h.description}, {h.statut === "resolu" && h.resoluLe ? `réparé le ${new Date(h.resoluLe).toLocaleDateString("fr-FR")}` : "toujours ouvert"}</li>)}
              </ul>
            </>
          )}
        </Pliable>
      </div>
    </article>
  );
}
