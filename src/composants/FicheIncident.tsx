"use client";
// Fiche incident (agent et mairie) : photo, type, gravité, explication, organisme, histoire du lieu, actions.
import { toast } from "sonner";
import { useCallback, useEffect, useRef, useState } from "react";
import { X, Camera, CheckCircle2, Hand, Pencil, Send, AlertTriangle, Clock } from "lucide-react";
import { appeler } from "@/client/api";
import { envoyerOuGarder } from "@/client/file-attente";
import { canevasDepuis, chargerImage, versJpeg } from "@/client/photo";
import { couleurGravite, couleurScore } from "@/client/couleurs";
import { categories, libellesGravite } from "@/domaine/categories";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { SanteTroncon } from "@/domaine/jumeau";

interface Detail {
  incident: IncidentVueAgent;
  photo: string | null;
  photoReparation: string | null;
  rue: string | null;
  equipement: { nom: string | null; type: string } | null;
  lieuSensible: { nom: string; distanceM: number | null } | null;
  sante: SanteTroncon | null;
  evenements: { type: string; date: string; statut: string; gravite: number; auteur: string }[];
  passages: { reponse: string; date: string }[];
  analyse: { fournisseur: string; simulee: boolean; erreur: string | null; categorieIa: string | null; categorieConfirmee: string | null } | null;
  historiqueLieu: { id: string; categorie: string; description: string; statut: string; creeLe: string; resoluLe: string | null; distanceM: number }[];
}

const libellesEvenement: Record<string, string> = {
  signale: "Signalé",
  confirme: "Confirmé",
  aggrave: "Aggravé",
  corrige: "Corrigé",
  pris_en_charge: "Pris en charge",
  repare: "Réparé",
  peut_etre_repare: "Peut-être réparé",
  transmis: "Transmis",
  planifie: "Planifié",
  rejete: "Rejeté",
  nouveau: "Rouvert",
  alerte_astreinte: "Alerte astreinte (simulée)",
  passage_oui: "Passage : toujours là",
  passage_non: "Passage : plus là",
  passage_pas_vu: "Passage : pas vu",
  type_corrige: "Type corrigé par l'habitant",
};

export const dateCourte = (d: string) => new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function FicheIncident({ id, onFermer, onChange, grand = false }: { id: string; onFermer: () => void; onChange?: () => void; grand?: boolean }) {
  const [d, setD] = useState<Detail | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [corriger, setCorriger] = useState(false);
  const input = useRef<HTMLInputElement>(null);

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

  async function agir(corps: Record<string, unknown>) {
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
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setOccupe(false);
    }
  }

  async function repare(f: File | undefined) {
    if (!f) return;
    setOccupe(true);
    try {
      const photo = await versJpeg(canevasDepuis(await chargerImage(f)));
      const { id: photoId } = await appeler<{ id: string }>("/api/photos", { method: "POST", json: { photo } });
      await agir({ action: "repare", photoId });
    } catch (e) {
      setErreur((e as Error).message);
      setOccupe(false);
    }
  }

  const taille = grand ? "py-4 text-lg" : "";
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
        <div>
          <p className="text-sm font-semibold text-texte-2">{i.libelleCategorie} · {i.libelleStatut}</p>
          <h2 id="fiche-titre" className="text-xl leading-snug">{i.titre ?? i.description}</h2>
          {d.rue && <p className="text-sm text-texte-2">{d.rue}</p>}
        </div>
        <button className="bouton-discret shrink-0" onClick={onFermer} aria-label="Fermer la fiche"><X aria-hidden /></button>
      </header>

      <div className="flex flex-wrap gap-2">
        {i.origine !== "terrain" && <span className="etiquette bg-[#fbf6ea] text-[#6b5216]">Origine : {i.origine === "synthetique" ? "synthétique (démo)" : i.origine}</span>}
        {i.analyseSimulee && i.origine === "terrain" && <span className="etiquette bg-fond-2 text-texte-2">Analyse simulée</span>}
        {i.aReverifier && <span className="etiquette bg-[#fdf3ea] text-[#7a3f06]"><Clock aria-hidden size={12} /> À revérifier</span>}
        <span className="etiquette bg-fond-2 text-texte-2">{i.fraicheur}</span>
      </div>

      {d.photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={d.photo} alt={`Photo : ${i.description}`} className="max-h-56 w-full rounded-[10px] bg-fond-2 object-contain" />
      )}
      {d.photoReparation && (
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={d.photoReparation} alt="Photo après réparation" className="max-h-40 w-full rounded-[10px] bg-fond-2 object-contain" />
          <figcaption className="text-sm text-texte-2">Après réparation</figcaption>
        </figure>
      )}

      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-[10px] bg-fond-2 p-3">
          <dt className="text-sm text-texte-2">Gravité</dt>
          <dd className="text-2xl font-bold" style={{ color: couleurGravite(i.gravite) }}>{i.gravite}<span className="text-base font-semibold"> / 5</span></dd>
          <dd className="text-sm">{libellesGravite[i.gravite]}</dd>
        </div>
        <div className="rounded-[10px] bg-fond-2 p-3">
          <dt className="text-sm text-texte-2">Priorité</dt>
          <dd className="text-2xl font-bold" style={{ color: couleurScore(i.score) }}>{i.score}<span className="text-base font-semibold"> / 100</span></dd>
          <dd className="text-sm">{i.nbSignalements} signalement{i.nbSignalements > 1 ? "s" : ""}</dd>
        </div>
      </dl>
      <p className="rounded-[10px] border-l-4 border-marine bg-marine-pale p-3">{i.explication}</p>
      {i.raisonGravite && <p className="text-sm text-texte-2">Gravité : {i.raisonGravite}</p>}
      {i.gravite >= 5 && ouvert && (
        <p className="flex items-center gap-2 rounded-[10px] bg-danger p-3 font-semibold text-white"><AlertTriangle aria-hidden /> Danger immédiat : alerte envoyée à l&apos;astreinte (simulée).</p>
      )}

      <dl className="space-y-1 text-sm">
        <div><dt className="inline text-texte-2">Organisme : </dt><dd className="inline font-semibold">{i.organisme ?? "—"}</dd> {i.organismeAConfirmer && <span className="etiquette ml-1 bg-fond-2 text-texte-2">À confirmer</span>}</div>
        {d.lieuSensible && <div><dt className="inline text-texte-2">Lieu sensible le plus proche : </dt><dd className="inline">{d.lieuSensible.nom}, à {d.lieuSensible.distanceM} m</dd></div>}
        {d.equipement && <div><dt className="inline text-texte-2">Équipement : </dt><dd className="inline">{d.equipement.nom ?? d.equipement.type}</dd></div>}
        <div><dt className="inline text-texte-2">Confiance de l&apos;analyse : </dt><dd className="inline">{Math.round(i.confiance * 100)} %</dd></div>
        {d.analyse && (
          <div>
            <dt className="inline text-texte-2">Analyse : </dt>
            <dd className="inline">
              {d.analyse.simulee ? "simulée (aucune IA n'a regardé la photo)" : `par ${d.analyse.fournisseur === "gemini" ? "Gemini" : "Mistral"}, sur la photo floutée`}
              {d.analyse.erreur && <span className="block text-[#7a3f06]">{d.analyse.erreur}</span>}
              {d.analyse.categorieConfirmee && d.analyse.categorieIa && d.analyse.categorieConfirmee !== d.analyse.categorieIa && <span className="block text-texte-2">Type corrigé par l&apos;habitant (proposé : {d.analyse.categorieIa}).</span>}
            </dd>
          </div>
        )}
      </dl>

      {ouvert && (
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Actions">
          {i.statut !== "pris_en_charge" && (
            <button className={`bouton-principal ${taille}`} onClick={() => agir({ action: "prendre" })} disabled={occupe}><Hand aria-hidden size={20} /> Prendre en charge</button>
          )}
          <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => repare(e.target.files?.[0])} aria-label="Photo de la réparation" />
          <button className={`bouton-principal ${taille}`} onClick={() => input.current?.click()} disabled={occupe}><Camera aria-hidden size={20} /> Réparé (photo)</button>
          <button className={`bouton-secondaire ${taille}`} onClick={() => setCorriger((x) => !x)} disabled={occupe} aria-expanded={corriger}><Pencil aria-hidden size={20} /> Corriger</button>
          <button className={`bouton-secondaire ${taille}`} onClick={() => agir({ action: "transmettre" })} disabled={occupe || i.statut === "transmis"}><Send aria-hidden size={20} /> Transmettre</button>
          {i.statut === "a_verifier" && i.origine === "capteur" && (
            <button className={`bouton-principal col-span-2 ${taille}`} onClick={() => agir({ action: "confirmer_capteur" })} disabled={occupe}><CheckCircle2 aria-hidden size={20} /> Confirmer le nid-de-poule</button>
          )}
          <button className={`bouton-discret col-span-2 flex-col gap-0 whitespace-normal ${taille}`} onClick={() => agir({ action: "repare" })} disabled={occupe || i.statut === "peut_etre_repare"}>
            <span>Réparé sans photo</span>
            <span className="text-sm font-normal text-texte-2">noté « peut-être réparé », à confirmer</span>
          </button>
          {i.statut === "a_verifier" && (
            <button className={`bouton-discret col-span-2 ${taille}`} onClick={() => agir({ action: "rejeter", raison: "Écarté après vérification" })} disabled={occupe}>Écarter (rien à faire)</button>
          )}
        </div>
      )}
      {corriger && (
        <div className="carte space-y-2 p-3">
          <label className="block text-sm">
            <span className="font-semibold">Type</span>
            <select className="champ mt-1" defaultValue={i.categorie} onChange={(e) => agir({ action: "corriger", categorie: e.target.value })}>
              {categories.map((c) => <option key={c.code} value={c.code}>{c.libelle}</option>)}
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-semibold">Gravité</span>
            <select className="champ mt-1" defaultValue={i.gravite} onChange={(e) => agir({ action: "corriger", gravite: Number(e.target.value) })}>
              {[1, 2, 3, 4, 5].map((g) => <option key={g} value={g}>{g} : {libellesGravite[g]}</option>)}
            </select>
          </label>
        </div>
      )}
      {i.statut === "resolu" && <button className="bouton-discret" onClick={() => agir({ action: "rouvrir" })} disabled={occupe}>Rouvrir (le problème est revenu)</button>}
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}

      {d.sante && (
        <section aria-labelledby="t-sante" className="space-y-1">
          <h3 id="t-sante" className="text-base">Santé de la rue : {d.sante.sante ?? "non observée"}{d.sante.sante !== null && " / 100"}</h3>
          <ul className="text-sm text-texte-2">
            {d.sante.detail.map((x, k) => <li key={k}>{x.libelle} : {x.points > 0 ? "+" : ""}{x.points}</li>)}
          </ul>
          <p className="text-xs text-texte-2">Indice de l&apos;équipe, pas une mesure officielle de la chaussée.</p>
        </section>
      )}

      <section aria-labelledby="t-hist" className="space-y-1">
        <h3 id="t-hist" className="text-base">Historique</h3>
        <ol className="space-y-1 border-l-2 border-bordure pl-3 text-sm">
          {d.evenements.map((e, k) => (
            <li key={k}><span className="text-texte-2">{dateCourte(e.date)}</span> · {libellesEvenement[e.type] ?? e.type} <span className="text-texte-2">(gravité {e.gravite}, {e.auteur})</span></li>
          ))}
        </ol>
      </section>
      {d.historiqueLieu.length > 0 && (
        <section aria-labelledby="t-lieu" className="space-y-1">
          <h3 id="t-lieu" className="text-base">Au même endroit</h3>
          <ul className="space-y-1 text-sm">
            {d.historiqueLieu.map((h) => (
              <li key={h.id}>{h.description} · <span className="text-texte-2">{h.statut === "resolu" ? `réparé le ${new Date(h.resoluLe!).toLocaleDateString("fr-FR")}` : h.statut}, à {h.distanceM} m</span></li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
