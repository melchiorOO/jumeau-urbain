"use client";
// Import en deux temps : on montre ce qui a été compris et ce que le tri change, puis la mairie ajoute.
import { useState } from "react";
import { FileUp, Inbox } from "lucide-react";
import { toast } from "sonner";
import { appeler } from "@/client/api";
import { decoderFichier, lireDemandes, LIGNES_MAX, type DemandeBrute } from "@/domaine/import-demandes";
import type { ApercuDemandes } from "@/serveur/demandes";
import { BilanDuRejeu } from "./BilanDuRejeu";

const PAQUET = 25; // chaque envoi reste court, même sur l'hébergement gratuit
const TAILLE_MAX_OCTETS = 2_000_000;
interface Lu { demandes: DemandeBrute[]; coupees: number; apercu: ApercuDemandes; exemple: boolean }

export function ImportDemandes({ onImporte }: { onImporte: () => void }) {
  const [texte, setTexte] = useState("");
  const [lu, setLu] = useState<Lu | null>(null);
  const [etape, setEtape] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  async function tenter(nom: string, action: () => Promise<void>) {
    setEtape(nom);
    setErreur(null);
    try {
      await action();
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEtape(null);
    }
  }
  async function lire(brut: string, exemple: boolean) {
    const toutes = lireDemandes(brut);
    if (!toutes.length) throw new Error("Aucune demande trouvée. Il faut une colonne « Demande », ou une demande par ligne.");
    const demandes = toutes.slice(0, LIGNES_MAX);
    const apercu = await appeler<ApercuDemandes>("/api/demandes/apercu", { method: "POST", json: { demandes } });
    setLu({ demandes, coupees: toutes.length - demandes.length, apercu, exemple });
  }
  const lireFichier = (f: File) => tenter("Lecture…", async () => {
    if (/\.(xlsx?|ods|pdf)$/i.test(f.name)) throw new Error("Dans Excel : Fichier, Enregistrer sous, puis « CSV ».");
    if (f.size > TAILLE_MAX_OCTETS) throw new Error("Fichier trop lourd (2 Mo au plus).");
    await lire(decoderFichier(await f.arrayBuffer()), false);
  });
  const essayer = () => tenter("Lecture…", async () => lire((await appeler<{ csv: string }>("/api/demandes/exemple")).csv, true));
  const ajouter = (l: Lu) => tenter("Ajout…", async () => {
    let ajoutees = 0, deja = 0;
    try {
      for (let k = 0; k < l.demandes.length; k += PAQUET) {
        const r = await appeler<{ ajoutees: number; deja: number }>("/api/demandes", { method: "POST", json: { demandes: l.demandes.slice(k, k + PAQUET), exemple: l.exemple } });
        ajoutees += r.ajoutees;
        deja += r.deja;
        setEtape(`Ajout… ${Math.min(100, Math.round(((k + PAQUET) / l.demandes.length) * 100))} %`);
      }
    } catch (e) {
      throw new Error(`${(e as Error).message} ${ajoutees} demandes déjà ajoutées : relancez, elles ne seront pas comptées deux fois.`);
    } finally {
      onImporte();
    }
    setLu(null);
    setTexte("");
    toast.success(`${ajoutees} demande${ajoutees > 1 ? "s" : ""} ajoutée${ajoutees > 1 ? "s" : ""}${deja ? `, ${deja} déjà connue${deja > 1 ? "s" : ""}` : ""}.`);
  });

  const alerte = erreur && <p role="alert" className="text-danger">{erreur}</p>;
  if (lu) return <Apercu lu={lu} etape={etape} alerte={alerte} onAjouter={() => ajouter(lu)} onAnnuler={() => { setLu(null); setErreur(null); }} />;
  return (
    <section aria-labelledby="t-import" className="space-y-3 rounded-[18px] bg-fond-2 p-4">
      <h2 id="t-import" className="flex items-center gap-2 text-lg"><Inbox aria-hidden size={20} /> Importer vos demandes</h2>
      <label className={`bouton-principal w-full cursor-pointer focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-marine ${etape ? "pointer-events-none opacity-50" : ""}`}>
        <FileUp aria-hidden size={20} /> {etape ?? "Choisir un tableau (CSV)"}
        <input type="file" accept=".csv,.txt,.tsv,text/csv,text/plain" className="sr-only" disabled={!!etape} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void lireFichier(f); }} />
      </label>
      <details>
        <summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-marine">Ou coller des courriels</summary>
        <textarea className="champ min-h-32 bg-white" value={texte} onChange={(e) => setTexte(e.target.value)} aria-label="Courriels ou demandes" placeholder={"Trou devant le 12 cours Mirabeau\nLampadaire éteint rue d'Italie"} />
        <button className="bouton-secondaire mt-2 w-full" disabled={!texte.trim() || !!etape} onClick={() => tenter("Lecture…", () => lire(texte, false))}>Lire ces demandes</button>
      </details>
      <button className="bouton-discret w-full" disabled={!!etape} onClick={essayer}>Essayer avec un exemple inventé</button>
      <p className="text-sm text-texte-2">Courriels et téléphones sont retirés. Ôtez les noms avant d&apos;importer.</p>
      {alerte}
    </section>
  );
}

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

/** Rien n'est écarté en silence : la mairie peut relire chaque demande. */
function Ecartees({ motif, textes }: { motif: string; textes: string[] }) {
  if (!textes.length) return null;
  return (
    <details>
      <summary className="cursor-pointer font-semibold text-[#7a3f06]">{textes.length} {motif} : pas ajoutée{textes.length > 1 ? "s" : ""}</summary>
      <ul className="mt-1 max-h-40 list-disc space-y-0.5 overflow-y-auto pl-5 text-sm">{textes.map((t, k) => <li key={k}>{t}</li>)}</ul>
    </details>
  );
}

function Apercu({ lu, etape, alerte, onAjouter, onAnnuler }: { lu: Lu; etape: string | null; alerte: React.ReactNode; onAjouter: () => void; onAnnuler: () => void }) {
  const a = lu.apercu;
  const aAjouter = a.ouvertes + a.dejaTraitees;
  return (
    <section aria-labelledby="t-apercu" className="space-y-4 rounded-[18px] bg-fond-2 p-4">
      <h2 id="t-apercu" className="text-lg">{pluriel(a.recues, "demande")} lue{a.recues > 1 ? "s" : ""}</h2>
      {lu.exemple && <p className="etiquette bg-corail-pale text-marine">Exemple inventé, dans de vraies rues</p>}
      <ul className="space-y-1">
        <li>{pluriel(a.ouvertes, "demande")} à traiter</li>
        {a.dejaTraitees > 0 && <li>{pluriel(a.dejaTraitees, "déjà traitée")} : pour l&apos;historique des rues</li>}
        {a.aClasser > 0 && <li>{a.aClasser} à classer par vous</li>}
        {lu.coupees > 0 && <li className="font-semibold">{lu.coupees} non lues : {LIGNES_MAX} au plus par fichier</li>}
      </ul>
      <Ecartees motif="sans rue reconnue" textes={a.nonLocalisees} />
      <Ecartees motif="pour la police" textes={a.police} />
      {a.rejeu && <BilanDuRejeu bilan={a.rejeu} />}
      <p className="text-sm text-texte-2">Tri par mots reconnus, sans IA. Place dans la rue approximative.</p>
      {alerte}
      <div className="grid grid-cols-[1.4fr_1fr] gap-2">
        <button className="bouton-principal" disabled={!!etape || aAjouter === 0} onClick={onAjouter}>{etape ?? "Ajouter"}</button>
        <button className="bouton-secondaire bg-white" disabled={!!etape} onClick={onAnnuler}>Annuler</button>
      </div>
    </section>
  );
}
