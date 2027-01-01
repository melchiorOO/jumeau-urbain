"use client";
// « Réparer le problème » : plein écran, un seul incident, une photo et un commentaire.
// Même façon de faire que le signalement de l'habitant, visages floutés sur le téléphone compris.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, ImageIcon, RotateCcw, X } from "lucide-react";
import { appeler } from "@/client/api";
import { flouterPourEnvoi } from "@/client/floutage";
import { canevasDepuis, chargerImage, versJpeg } from "@/client/photo";
import { BoutonGlisser } from "@/composants/mouvement/BoutonGlisser";

export function EcranReparer({ nom, onFermer, onRepare }: { nom: string; onFermer: () => void; onRepare: (r: { photoId: string | null; commentaire: string }) => Promise<void> }) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [commentaire, setCommentaire] = useState("");
  const [preparation, setPreparation] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const galerie = useRef<HTMLInputElement>(null);
  const titre = useRef<HTMLHeadingElement>(null);
  const fermer = useRef(onFermer);
  useEffect(() => {
    fermer.current = onFermer;
  });
  useEffect(() => {
    titre.current?.focus();
    const touche = (e: KeyboardEvent) => e.key === "Escape" && fermer.current();
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, []);

  async function choisir(f: File | undefined) {
    if (!f) return;
    setPreparation(true);
    setErreur(null);
    try {
      const { canevas, ok } = await flouterPourEnvoi(canevasDepuis(await chargerImage(f)));
      setPhoto(await versJpeg(canevas));
      if (!ok) setErreur("Floutage impossible : vérifiez qu'aucun visage n'est visible, sinon reprenez la photo.");
    } catch {
      setErreur("Impossible de lire cette photo.");
    } finally {
      setPreparation(false);
    }
  }

  async function envoyer(avecPhoto: boolean) {
    setEnvoi(true);
    setErreur(null);
    try {
      const photoId = avecPhoto ? (await appeler<{ id: string }>("/api/photos", { method: "POST", json: { photo } })).id : null;
      await onRepare({ photoId, commentaire: commentaire.trim() });
    } catch (e) {
      setErreur((e as Error).message);
      setEnvoi(false);
    }
  }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="t-reparer" className="fixed inset-0 z-[70] overflow-y-auto bg-white">
      <div className="mx-auto flex min-h-full w-full max-w-lg flex-col gap-4 px-4 py-6 text-lg">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h1 id="t-reparer" ref={titre} tabIndex={-1} className="text-2xl outline-none">Réparer le problème</h1>
            <p className="mt-1 text-xl font-semibold">{nom}</p>
          </div>
          <button className="appui flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-fond-2" onClick={onFermer} aria-label="Revenir à la fiche"><X aria-hidden size={20} /></button>
        </header>
        <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={(e) => choisir(e.target.files?.[0])} aria-label="Prendre une photo de la réparation" />
        <input ref={galerie} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => choisir(e.target.files?.[0])} aria-label="Choisir une photo de la réparation" />
        {photo ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`data:image/jpeg;base64,${photo}`} alt="Photo de la réparation" className="max-h-[42svh] w-full rounded-[18px] bg-fond-2 object-contain" />
            <button className="bouton-discret self-center" onClick={() => { setPhoto(null); setErreur(null); }} disabled={envoi}><RotateCcw aria-hidden size={18} /> Reprendre la photo</button>
          </>
        ) : (
          <>
            <button className="bouton-principal w-full py-5 text-xl" onClick={() => camera.current?.click()} disabled={preparation}><Camera aria-hidden /> {preparation ? "Préparation…" : "Prendre une photo"}</button>
            <button className="bouton-secondaire w-full" onClick={() => galerie.current?.click()} disabled={preparation}><ImageIcon aria-hidden /> Choisir une photo</button>
          </>
        )}
        <label className="block">
          <span className="mb-1 block font-semibold">Commentaire (facultatif)</span>
          <textarea className="champ min-h-24 text-lg" value={commentaire} maxLength={300} placeholder="ex. : rebouché, à surveiller" onChange={(e) => setCommentaire(e.target.value)} />
        </label>
        {erreur && <p role="alert" className="text-danger">{erreur}</p>}
        <div className="mt-auto space-y-2 pt-2">
          <BoutonGlisser libelle="Glisser pour terminer" libelleAccessible="Terminer la réparation" onFini={() => envoyer(true)} occupe={envoi} disabled={!photo} />
          {!photo && <button className="bouton-discret w-full text-base" onClick={() => envoyer(false)} disabled={envoi || preparation}>Terminer sans photo (à confirmer plus tard)</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
