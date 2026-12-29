"use client";
// Carte « Toujours là ? » : apparaît près d'un incident ouvert, jamais au volant, une fois par 24 h.
import { useEffect, useMemo, useState } from "react";
import { Check, X, EyeOff } from "lucide-react";
import { envoyerOuGarder } from "@/client/file-attente";
import { distanceM } from "@/domaine/geo";
import { peutDemander, type ReponsePassage } from "@/domaine/passages";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { EtatPosition } from "@/client/usePosition";

const CLE = "ju_passages_demandes";

function lireDemandes(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(CLE) ?? "{}");
  } catch {
    return {};
  }
}

const effets: Record<string, string> = {
  confirme: "Merci : incident confirmé.",
  peut_etre_repare: "Merci : noté « peut-être réparé ». Un deuxième « non » le clora.",
  resolu: "Merci : deuxième passage sans le voir, incident clos.",
  aucun: "Merci : passage noté.",
};

export function ToujoursLa({ incidents, etat, session, onPause, onChange }: { incidents: IncidentVueAgent[]; etat: EtatPosition | null; session: string; onPause: (p: boolean) => void; onChange: () => void }) {
  const [demandes, setDemandes] = useState<Record<string, string>>(lireDemandes);
  const [message, setMessage] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const candidat = useMemo(() => {
    if (!etat) return null;
    const maintenant = new Date();
    return (
      incidents
        .filter((i) => i.statut !== "resolu" && i.statut !== "rejete" && i.gravite < 5)
        .map((i) => ({ i, d: distanceM(etat.position, i.position) }))
        .filter(({ d, i }) => peutDemander({ distanceM: d, vitesseKmh: etat.vitesseKmh, derniereQuestion: demandes[i.id] ?? null, maintenant }).ok)
        .sort((a, b) => a.d - b.d)[0] ?? null
    );
  }, [incidents, etat, demandes]);

  // Le trajet simulé s'arrête le temps de répondre.
  useEffect(() => {
    onPause(!!candidat);
  }, [candidat, onPause]);

  function noter(id: string) {
    const n = { ...demandes, [id]: new Date().toISOString() };
    setDemandes(n);
    try {
      localStorage.setItem(CLE, JSON.stringify(n));
    } catch {
      /* stockage plein : la limite de 24 h reste vérifiée par le serveur */
    }
  }

  async function repondre(reponse: ReponsePassage) {
    if (!candidat || !etat) return;
    setEnvoi(true);
    try {
      const r = await envoyerOuGarder<{ effet: string }>("/api/passages", "POST", { incidentId: candidat.i.id, reponse, position: etat.position, vitesseKmh: etat.vitesseKmh, sessionAgent: session }, `« Toujours là ? » : ${reponse}`);
      setMessage(r.etat === "envoye" ? effets[r.data.effet] ?? "Merci." : "Pas de réseau : réponse gardée, elle partira au retour du réseau.");
      onChange();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      noter(candidat.i.id);
      setEnvoi(false);
      setTimeout(() => setMessage(null), 3500);
    }
  }

  if (message && !candidat) return <p role="status" className="apparait fixed inset-x-3 bottom-4 z-30 rounded-[14px] bg-marine p-4 text-center font-semibold text-white shadow-legere">{message}</p>;
  if (!candidat) return null;
  return (
    <section role="dialog" aria-labelledby="t-toujours" className="apparait fixed inset-x-3 bottom-4 z-30 space-y-3 rounded-[14px] border-2 border-marine bg-white p-4 shadow-legere">
      <p className="text-sm font-semibold text-texte-2">À {Math.round(candidat.d)} m de vous{etat?.simulee ? " (trajet simulé)" : ""}</p>
      <h2 id="t-toujours" className="text-2xl">Toujours là ?</h2>
      <p className="text-lg">{candidat.i.titre ?? candidat.i.description}</p>
      <div className="grid grid-cols-3 gap-2">
        <button className="bouton-principal flex-col py-4 text-lg" onClick={() => repondre("oui")} disabled={envoi}><Check aria-hidden size={28} /> Oui</button>
        <button className="bouton-secondaire flex-col py-4 text-lg" onClick={() => repondre("non")} disabled={envoi}><X aria-hidden size={28} /> Non</button>
        <button className="bouton-discret flex-col py-4 text-base" onClick={() => repondre("pas_vu")} disabled={envoi}><EyeOff aria-hidden size={26} /> Pas vu</button>
      </div>
      {message && <p role="status" className="text-sm">{message}</p>}
    </section>
  );
}
