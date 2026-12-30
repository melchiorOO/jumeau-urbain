"use client";
// Liens directs vers les trois espaces + formulaire « coller la clé ». La clé part au serveur et n'en revient jamais.
import { useEffect, useState } from "react";
import { Camera, HardHat, Landmark, KeyRound, Copy, Check, FlaskConical, ShieldCheck } from "lucide-react";
import { appeler } from "@/client/api";

interface Etat {
  mode: { fournisseur: string; clePresente: boolean; modele: string | null; pret: boolean };
  gemini: { cle: string | null; modele: string | null };
  mistral: { cle: string | null; modele: string | null };
}
interface Test { dureeMs: number; resultat: { fournisseur: string; simulee: boolean; categorie: string | null; description: string; confiance: number; erreur: string | null } }

const espaces = [
  { chemin: "/signaler", titre: "Habitant", texte: "Signaler un incident en photo", icone: Camera },
  { chemin: "/agent", titre: "Agent municipal", texte: "Carte, tournée, « Toujours là ? »", icone: HardHat },
  { chemin: "/mairie", titre: "Mairie", texte: "Jumeau, tournées, historique", icone: Landmark },
];

/** Image de test dessinée : une chaussée grise et un trou sombre. Aucune personne, aucune plaque. */
function imageDeTest(): string {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 480;
  const g = c.getContext("2d")!;
  g.fillStyle = "#6b6b6b";
  g.fillRect(0, 0, 640, 480);
  for (let k = 0; k < 4000; k++) {
    g.fillStyle = `rgba(${Math.random() > 0.5 ? 255 : 0},${Math.random() > 0.5 ? 255 : 0},${Math.random() > 0.5 ? 255 : 0},0.06)`;
    g.fillRect(Math.random() * 640, Math.random() * 480, 2, 2);
  }
  g.fillStyle = "#f2f2f2";
  g.fillRect(300, 0, 18, 140);
  g.fillRect(300, 360, 18, 120);
  const r = g.createRadialGradient(320, 260, 10, 320, 260, 120);
  r.addColorStop(0, "#151515");
  r.addColorStop(0.7, "#2c2a28");
  r.addColorStop(1, "#6b6b6b");
  g.fillStyle = r;
  g.beginPath();
  g.ellipse(320, 260, 150, 85, 0.2, 0, Math.PI * 2);
  g.fill();
  return c.toDataURL("image/jpeg", 0.82);
}

export function PanneauDev() {
  const [origine, setOrigine] = useState("");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [refus, setRefus] = useState<string | null>(null);
  const [fournisseur, setFournisseur] = useState<"gemini" | "mistral" | "simulation">("gemini");
  const [cle, setCle] = useState("");
  const [modele, setModele] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [test, setTest] = useState<Test | null>(null);
  const [copie, setCopie] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setOrigine(window.location.origin), 0);
    appeler<Etat>("/api/dev/cle")
      .then((e) => {
        setEtat(e);
        if (e.mode.fournisseur === "mistral" || e.mode.fournisseur === "simulation") setFournisseur(e.mode.fournisseur);
        setModele((e.mode.fournisseur === "mistral" ? e.mistral.modele : e.gemini.modele) ?? "");
      })
      .catch((e) => setRefus(e.message));
    return () => clearTimeout(t);
  }, []);

  function choisir(f: typeof fournisseur) {
    setFournisseur(f);
    setCle("");
    setModele((f === "mistral" ? etat?.mistral.modele : f === "gemini" ? etat?.gemini.modele : "") ?? "");
  }

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setOccupe(true);
    setMessage(null);
    setTest(null);
    try {
      await appeler("/api/dev/cle", { method: "POST", json: { fournisseur, ...(cle ? { cle } : {}), ...(modele ? { modele } : {}) } });
      setCle("");
      setEtat(await appeler<Etat>("/api/dev/cle"));
      setMessage("Enregistré dans .env, côté serveur. Actif tout de suite, sans redémarrer.");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setOccupe(false);
    }
  }

  async function tester() {
    setOccupe(true);
    setTest(null);
    setMessage(null);
    try {
      setTest(await appeler<Test>("/api/dev/test", { method: "POST", json: { image: imageDeTest() } }));
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setOccupe(false);
    }
  }

  function copier(url: string) {
    navigator.clipboard?.writeText(url).then(() => { setCopie(url); setTimeout(() => setCopie(null), 1500); });
  }

  const infos = fournisseur === "gemini" ? etat?.gemini : fournisseur === "mistral" ? etat?.mistral : null;
  const pretPourTest = etat?.mode.pret && etat.mode.fournisseur !== "simulation";

  return (
    <div className="mt-6 space-y-8">
      <section aria-labelledby="t-liens">
        <h2 id="t-liens" className="mb-3 text-lg">Les trois liens</h2>
        <ul className="space-y-2">
          {espaces.map(({ chemin, titre, texte, icone: Icone }) => (
            <li key={chemin} className="carte flex items-center gap-3 p-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-marine text-white"><Icone aria-hidden size={20} /></span>
              <a href={chemin} className="min-w-0 flex-1">
                <span className="block font-semibold">{titre}</span>
                <span className="block truncate text-sm text-texte-2">{origine}{chemin} · {texte}</span>
              </a>
              <button className="bouton-discret h-11 w-11 p-0" onClick={() => copier(`${origine}${chemin}`)} aria-label={`Copier le lien ${titre}`}>
                {copie === `${origine}${chemin}` ? <Check aria-hidden size={18} /> : <Copy aria-hidden size={18} />}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-texte-2">Sur ce PC et le réseau de la maison, pas de code. À travers le lien téléphone (« npm run telephone »), les codes agent et mairie restent demandés.</p>
      </section>

      <section aria-labelledby="t-cle" className="rounded-[18px] bg-fond-2 p-4">
        <h2 id="t-cle" className="flex items-center gap-2 text-lg"><KeyRound aria-hidden size={20} /> Clé de l&apos;IA</h2>
        {refus ? (
          <p role="alert" className="mt-2 text-danger">{refus}</p>
        ) : !etat ? (
          <p className="mt-2 text-texte-2">Chargement…</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-texte-2">
              En ce moment : <b className="text-texte">{etat.mode.fournisseur}</b>
              {etat.mode.fournisseur !== "simulation" && <> · clé {etat.mode.clePresente ? "présente" : "absente"} · modèle {etat.mode.modele ?? "non choisi"}</>}
              {etat.mode.pret ? " · prêt" : " · incomplet"}
            </p>
            <form onSubmit={enregistrer} className="mt-4 space-y-3">
              <div role="radiogroup" aria-label="Fournisseur" className="grid grid-cols-3 gap-1 rounded-full bg-white p-1 text-sm font-semibold">
                {(["gemini", "mistral", "simulation"] as const).map((f) => (
                  <button type="button" key={f} role="radio" aria-checked={fournisseur === f} onClick={() => choisir(f)} className={`rounded-full py-2 capitalize transition-colors ${fournisseur === f ? "bg-marine text-white" : "text-texte-2"}`}>{f}</button>
                ))}
              </div>
              {fournisseur !== "simulation" && (
                <>
                  <label className="block text-sm font-semibold">
                    Clé API {infos?.cle && <span className="font-normal text-texte-2">(actuelle : {infos.cle})</span>}
                    <input className="champ mt-1 bg-white font-mono" type="password" autoComplete="off" spellCheck={false} value={cle} onChange={(e) => setCle(e.target.value.trim())} placeholder={infos?.cle ? "Laisser vide pour garder l'actuelle" : "Collez la clé ici"} />
                  </label>
                  <label className="block text-sm font-semibold">
                    Modèle
                    <input className="champ mt-1 bg-white font-mono" value={modele} onChange={(e) => setModele(e.target.value.trim())} placeholder={fournisseur === "gemini" ? "nom du modèle Flash courant" : "nom du modèle de vision courant"} />
                  </label>
                  <p className="text-xs text-texte-2">
                    Nom exact à vérifier sur {fournisseur === "gemini" ? "ai.google.dev/gemini-api/docs/models" : "docs.mistral.ai"}.
                    {fournisseur === "mistral" && " L'API Mistral est payante."}
                    {fournisseur === "gemini" && " Offre gratuite : Google peut utiliser ce qui est envoyé, d'où le floutage avant envoi."}
                  </p>
                </>
              )}
              <button className="bouton-principal w-full" disabled={occupe || (fournisseur !== "simulation" && !cle && !infos?.cle)}>{occupe ? "Enregistrement…" : "Enregistrer"}</button>
            </form>
            <p className="mt-3 flex gap-2 text-xs text-texte-2"><ShieldCheck aria-hidden size={16} className="shrink-0" />La clé est écrite dans .env (exclu de Git) et n&apos;est jamais renvoyée au navigateur : seuls ses 4 derniers caractères s&apos;affichent.</p>

            {pretPourTest && (
              <div className="mt-4 border-t border-bordure pt-4">
                <button className="bouton-secondaire w-full bg-white" onClick={tester} disabled={occupe}><FlaskConical aria-hidden size={18} /> Tester : 1 appel à {etat.mode.fournisseur}{etat.mode.fournisseur === "mistral" ? " (payant)" : ""}</button>
                <p className="mt-1 text-xs text-texte-2">Envoie une image dessinée (une chaussée et un trou, sans personne ni plaque).</p>
              </div>
            )}
          </>
        )}
        {message && <p role="status" className="mt-3 text-sm font-semibold">{message}</p>}
        {test && (
          <div role="status" className={`mt-3 rounded-[12px] p-3 text-sm ${test.resultat.erreur || test.resultat.simulee ? "bg-[#fff6e8] text-[#7a3f06]" : "bg-[#e6f6ec] text-[#145c33]"}`}>
            {test.resultat.erreur ? (
              <p><b>Échec :</b> {test.resultat.erreur}</p>
            ) : (
              <p><b>Réponse de {test.resultat.fournisseur}</b> en {(test.dureeMs / 1000).toFixed(1).replace(".", ",")} s : {test.resultat.description} ({test.resultat.categorie ?? "non classé"}, confiance {Math.round(test.resultat.confiance * 100)} %).</p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
