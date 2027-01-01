"use client";
// Parcours habitant : photo, détail, confirmation du type. Moins d'une minute, une action par écran.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Camera, ImageIcon, MapPin, Check, Pencil, Search, Images, UserX, ScanFace } from "lucide-react";
import { appeler, ErreurAppel } from "@/client/api";
import { idNavigateur, nouvelId } from "@/client/navigateur";
import { canevasDepuis, chargerImage, positionExif, versJpeg } from "@/client/photo";
import { flouterPourEnvoi } from "@/client/floutage";
import { MasquerZone } from "./MasquerZone";
import { BoutonGlisser } from "@/composants/mouvement/BoutonGlisser";
import { categories } from "@/domaine/categories";
import { exemplesPhotos } from "@/ia/exemples";
import { PointsChaleur } from "@/composants/mouvement/PointsChaleur";

const CartePosition = dynamic(() => import("@/composants/carte/CartePosition").then((m) => m.CartePosition), {
  ssr: false,
  loading: () => <div className="h-[220px] animate-pulse rounded-[12px] bg-fond-2" />,
});

const CENTRE_PAR_DEFAUT: [number, number] = [5.4474, 43.5297];
const CLE_BROUILLON = "ju_brouillon";

type Etape = "photo" | "detail" | "confirmation" | "merci";
interface Brouillon {
  envoiId?: string; // renvoyé tel quel après une coupure : le serveur reconnaît l'envoi et ne le compte qu'une fois
  photo: string | null; // base64 JPEG
  apercu: string | null; // data URL pour l'affichage
  exempleId: string | null;
  texte: string;
  position: [number, number] | null;
  source: "navigateur" | "exif" | "manuelle";
  floutageOk: boolean;
  visages?: number;
}
interface Reponse {
  etat: "enregistre" | "police" | "deja_signale";
  message: string;
  signalementId?: string;
  suiviCode?: string;
  categorie?: string | null;
  libelle?: string | null;
  analyseSimulee?: boolean;
  transmisA?: string | null;
}

const vide: Brouillon = { photo: null, apercu: null, exempleId: null, texte: "", position: null, source: "navigateur", floutageOk: false };

/** integre : posé dans l'accueil du site, qui a déjà sa balise main et du contenu en dessous. */
export function Signaler({ integre = false }: { integre?: boolean }) {
  const [etape, setEtape] = useState<Etape>("photo");
  const [b, setEtatB] = useState<Brouillon>(vide);
  const courant = useRef<Brouillon>(vide); // le brouillon du moment, lisible par une réponse tardive
  function setB(d: Brouillon) {
    courant.current = d;
    setEtatB(d);
  }
  const [message, setMessage] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [positionInfo, setPositionInfo] = useState<string | null>(null);
  const [reponse, setReponse] = useState<Reponse | null>(null);
  const [exemples, setExemples] = useState(false);
  const [masquer, setMasquer] = useState(false);
  const inputCamera = useRef<HTMLInputElement>(null);
  const inputGalerie = useRef<HTMLInputElement>(null);

  // Dans l'accueil, l'écran suivant peut être plus court : on revient en haut de la feuille.
  const haut = useRef<HTMLDivElement>(null);
  const etapeVue = useRef<Etape>("photo");
  useEffect(() => {
    if (integre && etapeVue.current !== etape) haut.current?.scrollIntoView({ block: "start" });
    etapeVue.current = etape;
  }, [etape, integre]);

  // Un brouillon resté après une coupure de réseau est repris.
  useEffect(() => {
    const t = setTimeout(reprendreBrouillon, 0);
    return () => clearTimeout(t);
    function reprendreBrouillon() {
    try {
      const brut = localStorage.getItem(CLE_BROUILLON);
      if (brut) {
        const d = JSON.parse(brut) as Brouillon;
        if (d.photo || d.exempleId) {
          setB(d);
          setEtape("detail");
          setMessage("Votre signalement précédent n'était pas parti. Il est prêt à être envoyé.");
        }
      }
    } catch {
      /* brouillon illisible : on repart de zéro */
    }
    }
  }, []);

  function garder(d: Brouillon) {
    setB(d);
    try {
      localStorage.setItem(CLE_BROUILLON, JSON.stringify(d));
    } catch {
      /* stockage plein : le brouillon reste en mémoire */
    }
  }

  /** La position arrive tard : elle s'ajoute au brouillon du moment (photo masquée entre-temps comprise), ou est ignorée. */
  function ajouterPosition(base: Brouillon, position: Brouillon["position"], source: Brouillon["source"]) {
    const actuel = courant.current;
    if (actuel.envoiId !== base.envoiId || actuel.position !== base.position) return false; // envoyé, recommencé, ou repère déjà placé
    garder({ ...actuel, position, source });
    return true;
  }

  function demanderPosition(base: Brouillon) {
    // Hors https (lien téléphone en http://192.168.…), le téléphone ne donne jamais la position.
    if (!("geolocation" in navigator) || !window.isSecureContext) {
      setPositionInfo("Position non disponible : touchez la carte pour placer le repère, ou cherchez une adresse.");
      garder({ ...base, position: base.position ?? CENTRE_PAR_DEFAUT, source: "manuelle" });
      return;
    }
    setPositionInfo("Recherche de votre position…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (ajouterPosition(base, [p.coords.longitude, p.coords.latitude], "navigateur")) setPositionInfo("Déplacez le repère si besoin.");
      },
      () => {
        if (ajouterPosition(base, base.position ?? CENTRE_PAR_DEFAUT, base.position ? base.source : "manuelle"))
          setPositionInfo(base.position ? "Position lue dans la photo. Déplacez le repère si besoin." : "Position refusée : touchez la carte pour placer le repère, ou cherchez une adresse.");
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
    );
  }

  async function choisirFichier(f: File | undefined) {
    if (!f) return;
    setOccupe(true);
    setMessage(null);
    try {
      if (!f.type.startsWith("image/")) throw new Error("Ce fichier n'est pas une image.");
      const exif = await positionExif(f); // avant compression : le canevas efface l'EXIF
      const img = await chargerImage(f);
      const canevas = canevasDepuis(img);
      const floute = await flouterPourEnvoi(canevas);
      const photo = await versJpeg(floute.canevas);
      const d: Brouillon = { ...vide, envoiId: nouvelId(), photo, apercu: `data:image/jpeg;base64,${photo}`, position: exif, source: exif ? "exif" : "navigateur", floutageOk: floute.ok, visages: floute.visages };
      garder(d);
      setEtape("detail");
      demanderPosition(d);
    } catch (e) {
      setMessage((e as Error).message || "Impossible de lire cette photo.");
    } finally {
      setOccupe(false);
    }
  }

  async function choisirExemple(id: string) {
    const ex = exemplesPhotos.find((x) => x.id === id)!;
    setOccupe(true);
    try {
      const img = await chargerImage(ex.fichier);
      const photo = await versJpeg(canevasDepuis(img, 1200));
      const d: Brouillon = { ...vide, envoiId: nouvelId(), photo, apercu: `data:image/jpeg;base64,${photo}`, exempleId: id, floutageOk: true };
      garder(d);
      setExemples(false);
      setEtape("detail");
      demanderPosition(d);
    } finally {
      setOccupe(false);
    }
  }

  async function envoyer() {
    if (!b.position) return;
    setOccupe(true);
    setMessage(null);
    try {
      const r = await appeler<Reponse>("/api/signalements", {
        method: "POST",
        json: { envoiId: b.envoiId ?? null, photo: b.photo, exempleId: b.exempleId, texte: b.texte, position: b.position, sourcePosition: b.source, navigateurId: idNavigateur(), contact: null, floutageOk: b.floutageOk },
      });
      courant.current = vide; // une position qui arriverait encore ne recrée pas le brouillon
      localStorage.removeItem(CLE_BROUILLON);
      setReponse(r);
      setEtape(r.etat === "enregistre" && r.signalementId && r.suiviCode ? "confirmation" : "merci");
    } catch (e) {
      setMessage(e instanceof ErreurAppel && e.status === 0 ? "Pas de réseau. Votre photo et votre texte sont gardés : réessayez dès que possible." : (e as Error).message);
    } finally {
      setOccupe(false);
    }
  }

  const Cadre = integre ? "div" : "main";
  return (
    <Cadre ref={haut} className="mx-auto w-full max-w-lg flex-1 scroll-mt-4 px-4 py-6 text-lg">
      <Progression etape={etape} />
      {message && (
        <p role="alert" className="mb-4 rounded-[12px] border border-attention bg-[#fdf3ea] p-3 text-base text-[#7a3f06]">
          {message}
        </p>
      )}

      {etape === "photo" && (
        <section aria-labelledby="t-photo" className="space-y-4">
          <h1 id="t-photo" className="text-2xl">Signaler un problème</h1>
          <input ref={inputCamera} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => choisirFichier(e.target.files?.[0])} aria-label="Prendre une photo" />
          <input ref={inputGalerie} type="file" accept="image/*" className="sr-only" onChange={(e) => choisirFichier(e.target.files?.[0])} aria-label="Choisir une photo" />
          <button className="bouton-principal w-full py-5 text-xl" onClick={() => inputCamera.current?.click()} disabled={occupe}>
            <Camera aria-hidden /> Prendre une photo
          </button>
          <button className="bouton-secondaire w-full" onClick={() => inputGalerie.current?.click()} disabled={occupe}>
            <ImageIcon aria-hidden /> Choisir une photo
          </button>
          <button className="bouton-discret w-full text-base" onClick={() => setExemples((x) => !x)} aria-expanded={exemples}>
            <Images aria-hidden size={18} /> Utiliser une photo d&apos;exemple (démo)
          </button>
          {exemples && (
            <ul className="grid grid-cols-3 gap-2" aria-label="Photos d'exemple">
              {exemplesPhotos.map((ex) => (
                <li key={ex.id}>
                  <button className="carte w-full overflow-hidden text-left text-sm" onClick={() => choisirExemple(ex.id)} disabled={occupe}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ex.fichier} alt="" width={160} height={120} className="aspect-[4/3] w-full object-cover" />
                    <span className="block p-1.5">{ex.titre}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {occupe && <p role="status" className="text-texte-2">Préparation de la photo…</p>}
          <ul className="mt-2 space-y-3 border-t border-bordure pt-5 text-base text-texte-2" aria-label="Bon à savoir">
            <li className="flex gap-3"><UserX aria-hidden size={22} className="shrink-0 text-marine" /> Sans compte : on ne vous demande pas qui vous êtes.</li>
            <li className="flex gap-3"><ScanFace aria-hidden size={22} className="shrink-0 text-marine" /> Les visages sont floutés sur votre téléphone, avant l&apos;envoi.</li>
          </ul>
        </section>
      )}

      {etape === "detail" && (
        <section aria-labelledby="t-detail" className="space-y-4">
          <h1 id="t-detail" className="text-2xl">Où est-ce ?</h1>
          {b.apercu && (
            <div className="relative overflow-hidden rounded-[12px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={b.apercu} alt="Votre photo" className={`max-h-48 w-full object-cover transition-[filter,opacity] duration-500 ${occupe ? "opacity-40 blur-[3px]" : ""}`} />
              {occupe && <PointsChaleur className="monte absolute inset-0 h-full w-full" />}
            </div>
          )}
          {b.photo && !b.exempleId && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-texte-2">
              <span>{b.floutageOk ? (b.visages ? `${b.visages} visage(s) flouté(s) sur votre téléphone.` : "Aucun visage repéré.") : "Floutage automatique indisponible : la photo ne sera montrée à aucune IA externe."}</span>
              <button className="bouton-discret px-2 py-1 text-sm" onClick={() => setMasquer(true)}>Masquer une zone (plaque, visage)</button>
            </div>
          )}
          {masquer && b.photo && (
            <MasquerZone
              photo={b.photo}
              onAnnuler={() => setMasquer(false)}
              onFini={(photo) => {
                setMasquer(false);
                garder({ ...b, photo, apercu: `data:image/jpeg;base64,${photo}` });
              }}
            />
          )}
          <label className="block">
            <span className="mb-1 block font-semibold">En deux ou trois mots (facultatif)</span>
            <input className="champ text-lg" value={b.texte} maxLength={200} placeholder="ex. : ça fait trois semaines" onChange={(e) => garder({ ...b, texte: e.target.value })} />
          </label>
          <div className="space-y-2">
            <p className="flex items-center gap-2 font-semibold">
              <MapPin aria-hidden size={20} className="text-marine" /> Position
            </p>
            {positionInfo && <p className="text-base text-texte-2">{positionInfo}</p>}
            {b.position && <CartePosition position={b.position} onChange={(p) => garder({ ...b, position: p, source: "manuelle" })} />}
            <RechercheAdresse onChoix={(p) => garder({ ...b, position: p, source: "manuelle" })} proche={b.position ?? CENTRE_PAR_DEFAUT} />
          </div>
          <BoutonGlisser libelle="Glisser pour signaler" libelleAccessible="Envoyer le signalement" occupe={occupe} disabled={!b.position} onFini={envoyer} />
          <button className="bouton-discret w-full text-base" onClick={() => { localStorage.removeItem(CLE_BROUILLON); setB(vide); setMessage(null); setEtape("photo"); }}>
            Recommencer avec une autre photo
          </button>
        </section>
      )}

      {etape === "confirmation" && reponse && (
        <Confirmation reponse={reponse} onFini={(transmisA) => { setReponse({ ...reponse, transmisA: transmisA ?? reponse.transmisA }); setEtape("merci"); }} onDejaSignale={(m) => { setReponse({ ...reponse, etat: "deja_signale", message: m }); setEtape("merci"); }} />
      )}

      {etape === "merci" && reponse && <Merci reponse={reponse} onNouveau={() => { setB(vide); setReponse(null); setEtape("photo"); }} />}
    </Cadre>
  );
}

function Progression({ etape }: { etape: Etape }) {
  const n = { photo: 1, detail: 2, confirmation: 3, merci: 3 }[etape];
  return (
    <p className="mb-5" aria-live="polite">
      <span className="sr-only">Étape {n} sur 3</span>
      <span className="block h-1.5 w-full overflow-hidden rounded-full bg-marine-pale">
        <span className="block h-1.5 w-full origin-left rounded-full bg-marine transition-transform duration-500 ease-[var(--courbe-douce)]" style={{ transform: `scaleX(${n / 3})` }} />
      </span>
    </p>
  );
}

function RechercheAdresse({ onChoix, proche }: { onChoix: (p: [number, number]) => void; proche: [number, number] }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<{ label: string; p: [number, number] }[]>([]);
  const [info, setInfo] = useState<string | null>(null);
  async function chercher(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 3) return;
    setInfo("Recherche…");
    try {
      // Géoplateforme (IGN), service public d'adresses, sans clé.
      const r = await fetch(`https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(q)}&limit=5&lon=${proche[0]}&lat=${proche[1]}`);
      const j = (await r.json()) as { features: { properties: { label: string }; geometry: { coordinates: [number, number] } }[] };
      setRes(j.features.map((f) => ({ label: f.properties.label, p: f.geometry.coordinates })));
      setInfo(j.features.length ? null : "Aucune adresse trouvée.");
    } catch {
      setInfo("Recherche d'adresse indisponible. Touchez la carte pour placer le repère.");
    }
  }
  return (
    <form onSubmit={chercher} className="space-y-2" role="search">
      <div className="flex gap-2">
        <input className="champ text-base" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ou cherchez une adresse" aria-label="Chercher une adresse" />
        <button className="bouton-secondaire px-4" aria-label="Chercher">
          <Search aria-hidden size={20} />
        </button>
      </div>
      {info && <p className="text-base text-texte-2">{info}</p>}
      {res.length > 0 && (
        <ul className="carte divide-y divide-bordure text-base">
          {res.map((r) => (
            <li key={r.label}>
              <button type="button" className="w-full px-3 py-2 text-left hover:bg-marine-pale" onClick={() => { onChoix(r.p); setRes([]); setQ(r.label); }}>
                {r.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

function Confirmation({ reponse, onFini, onDejaSignale }: { reponse: Reponse; onFini: (transmisA?: string | null) => void; onDejaSignale: (m: string) => void }) {
  const [corriger, setCorriger] = useState(!reponse.categorie);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function choisir(categorie: string) {
    setOccupe(true);
    setErreur(null);
    try {
      const r = await appeler<{ transmisA: string | null }>(`/api/signalements/${reponse.signalementId}`, { method: "PATCH", json: { navigateurId: idNavigateur(), categorie } });
      onFini(r.transmisA);
    } catch (e) {
      if (e instanceof ErreurAppel && e.status === 409) onDejaSignale(e.message);
      else setErreur((e as Error).message);
    } finally {
      setOccupe(false);
    }
  }
  return (
    <section aria-labelledby="t-conf" className="space-y-4">
      {reponse.categorie && !corriger ? (
        <>
          <h1 id="t-conf" className="text-2xl">On a compris : {reponse.libelle?.toLowerCase()}. C&apos;est bien ça ?</h1>
          {reponse.analyseSimulee && <p className="etiquette bg-fond-2 text-texte-2">Analyse simulée : aucune IA n&apos;a regardé la photo</p>}
          <div className="grid grid-cols-2 gap-3">
            <button className="bouton-principal py-4" onClick={() => choisir(reponse.categorie!)} disabled={occupe}>
              <Check aria-hidden /> Oui
            </button>
            <button className="bouton-secondaire py-4" onClick={() => setCorriger(true)} disabled={occupe}>
              <Pencil aria-hidden /> Corriger
            </button>
          </div>
        </>
      ) : (
        <>
          <h1 id="t-conf" className="text-2xl">{reponse.categorie ? "De quoi s'agit-il ?" : "Nous n'avons pas reconnu le problème. De quoi s'agit-il ?"}</h1>
          <ul className="grid gap-2">
            {categories.map((c) => (
              <li key={c.code}>
                <button className="bouton-secondaire w-full justify-start text-left" onClick={() => choisir(c.code)} disabled={occupe}>
                  {c.libelle}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}
    </section>
  );
}

function Merci({ reponse, onNouveau }: { reponse: Reponse; onNouveau: () => void }) {
  const [contact, setContact] = useState("");
  const [suivi, setSuivi] = useState<string | null>(null);
  async function suivre(e: React.FormEvent) {
    e.preventDefault();
    try {
      await appeler(`/api/suivi/${reponse.suiviCode}`, { method: "POST", json: { contact } });
      setSuivi("C'est noté. Vous serez prévenu sur la page de suivi (démonstration : aucun message réel n'est envoyé).");
    } catch (err) {
      setSuivi((err as Error).message);
    }
  }
  if (reponse.etat !== "enregistre")
    return (
      <section className="space-y-4">
        <h1 className="text-2xl">{reponse.etat === "police" ? "Demande non traitée ici" : "Déjà signalé"}</h1>
        <p>{reponse.message}</p>
        <button className="bouton-secondaire w-full" onClick={onNouveau}>Signaler autre chose</button>
      </section>
    );
  return (
    <section className="space-y-5">
      <h1 className="text-2xl">Merci, votre signalement est enregistré.</h1>
      {reponse.transmisA && (
        <p className="rounded-[12px] bg-marine-pale p-3">
          Ce problème ne relève pas directement de la mairie : on a transmis à <strong>{reponse.transmisA}</strong>.
          <span className="mt-1 block text-base text-texte-2">Démonstration : aucun message réel n&apos;est envoyé.</span>
        </p>
      )}
      <div className="carte space-y-3 p-4">
        <p className="font-semibold">Suivre mon signalement</p>
        <Link className="bouton-secondaire w-full" href={`/suivi/${reponse.suiviCode}`}>
          Voir le suivi (code {reponse.suiviCode})
        </Link>
        <form onSubmit={suivre} className="space-y-2">
          <label className="block text-base">
            <span className="mb-1 block">Être prévenu (facultatif) : e-mail ou téléphone</span>
            <input className="champ" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={120} autoComplete="email" />
          </label>
          <button className="bouton-discret" disabled={!contact.trim()}>Me prévenir</button>
          {suivi && <p className="text-base text-texte-2">{suivi}</p>}
        </form>
      </div>
      <button className="bouton-principal w-full" onClick={onNouveau}>Signaler autre chose</button>
    </section>
  );
}
