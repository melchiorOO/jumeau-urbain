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
  confirme: "Merci : incident confirmé.",
  peut_etre_repare: "Merci : noté « peut-être réparé ». Un deuxième « non » le clora.",
  resolu: "Merci : deuxième passage sans le voir, incident clos.",
  aucun: "Merci : passage noté.",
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
      const r = await envoyerOuGarder<{ effet: string }>("/api/passages", "POST", { incidentId: candidat.i.id, reponse, position: etat.position, vitesseKmh: etat.vitesseKmh, sessionAgent: session }, `« Toujours là ? » : ${reponse}`);
      setMessage(r.etat === "envoye" ? effets[r.data.effet] ?? "Merci." : "Pas de réseau : réponse gardée, elle partira au retour du réseau.");
      onChange();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      noter(candidat.i.id);
      setEnvoi(false);
      setTimeout(() => setMessage(null), 3500);
    }
  }

  // Notification empilée, posée au-dessus du menu du bas.
  const pile = "apparait fixed inset-x-3 bottom-[7.5rem] z-30 mx-auto max-w-[480px]";
  if (message && !candidat)
    return (
      <p role="status" className={`${pile} flex items-center gap-3 rounded-[22px] bg-dock p-4 font-semibold text-white shadow-forte`}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-correct"><Check aria-hidden size={18} /></span>
        {message}
      </p>
    );
  if (!candidat) return null;
  return (
    <section role="dialog" aria-labelledby="t-toujours" className={pile}>
      <span aria-hidden className="absolute inset-x-6 -bottom-2 h-6 rounded-b-[22px] bg-dock/40" />
      <span aria-hidden className="absolute inset-x-3 -bottom-1 h-6 rounded-b-[22px] bg-dock/70" />
      <div className="relative space-y-3 overflow-hidden rounded-[24px] bg-dock p-4 text-white shadow-forte">
        <span aria-hidden className="pointer-events-none absolute -top-14 -right-8 h-36 w-36 rounded-full bg-corail/30 blur-3xl" />
        <p className="flex items-center gap-2 text-sm text-white/70">
          <span className="relative flex h-2.5 w-2.5"><span className="absolute inset-0 animate-ping rounded-full bg-corail" /><span className="relative h-2.5 w-2.5 rounded-full bg-corail" /></span>
          À {Math.round(candidat.d)} m de vous{etat?.simulee ? " · trajet simulé" : ""}
        </p>
        <div>
          <h2 id="t-toujours" className="text-2xl text-white">Toujours là ?</h2>
          <p className="text-lg text-white/90">{candidat.i.titre ?? candidat.i.description}</p>
        </div>
        <div className="grid grid-cols-[1.3fr_1fr_1fr] gap-2">
          <button className="bouton-principal min-h-14 text-lg" onClick={() => repondre("oui")} disabled={envoi}><Check aria-hidden size={22} /> Oui</button>
          <button className="bouton min-h-14 bg-white/12 text-lg text-white hover:bg-white/20" onClick={() => repondre("non")} disabled={envoi}><X aria-hidden size={22} /> Non</button>
          <button className="bouton min-h-14 bg-white/12 text-base text-white hover:bg-white/20" onClick={() => repondre("pas_vu")} disabled={envoi}><EyeOff aria-hidden size={20} /> Pas vu</button>
        </div>
        {message && <p role="status" className="text-sm text-white/80">{message}</p>}
      </div>
    </section>
  );
}
