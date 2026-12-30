"use client";
// Assistant de la mairie : on pose une question, il répond avec les données de la plateforme.
// Réponses simulées par des règles, et c'est écrit : aucune IA n'est branchée ici.
import { useEffect, useRef, useState } from "react";
import { ArrowUp, MessageCircle, X } from "lucide-react";
import { appeler } from "@/client/api";
import { EXEMPLES } from "@/domaine/assistant";

interface Reponse { texte: string; lignes: { libelle: string; incidentId?: string }[]; trouve: boolean }
interface Echange { question: string; reponse: Reponse | null }

export function Assistant({ onIncident }: { onIncident: (id: string) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const [question, setQuestion] = useState("");
  const [echanges, setEchanges] = useState<Echange[]>([]);
  const fin = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const attente = echanges.at(-1)?.reponse === null;
  useEffect(() => {
    if (ouvert) champ.current?.focus();
  }, [ouvert]);
  useEffect(() => {
    fin.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [echanges]);

  async function demander(q: string) {
    const texte = q.trim();
    if (!texte || attente) return;
    setQuestion("");
    setEchanges((l) => [...l, { question: texte, reponse: null }]);
    const reponse = await appeler<Reponse>("/api/assistant", { method: "POST", json: { question: texte } }).catch((e: Error) => ({ texte: e.message, lignes: [], trouve: false }));
    setEchanges((l) => [...l.slice(0, -1), { question: texte, reponse }]);
  }
  function fermer() {
    setOuvert(false);
    bouton.current?.focus();
  }

  return (
    <>
      <button ref={bouton} className={`appui fixed right-4 bottom-4 z-40 flex h-14 w-14 items-center justify-center gap-2 rounded-full bg-corail lg:bottom-10 lg:h-16 lg:w-auto lg:px-5 text-lg font-bold text-marine-fonce shadow-forte ${ouvert ? "invisible" : ""}`} onClick={() => setOuvert(true)}>
        <MessageCircle aria-hidden size={24} /> <span className="sr-only lg:not-sr-only">Assistant</span>
      </button>
      {ouvert && (
        <section role="dialog" aria-labelledby="t-assistant" onKeyDown={(e) => e.key === "Escape" && fermer()} className="monte fixed inset-0 z-50 flex flex-col bg-white sm:inset-auto sm:right-4 sm:bottom-4 sm:h-[min(640px,calc(100svh-6rem))] sm:w-[400px] sm:rounded-[28px] sm:shadow-forte">
          <header className="flex items-center justify-between gap-2 border-b border-bordure p-4">
            <div>
              <h2 id="t-assistant" className="text-xl">Assistant</h2>
              <p className="etiquette mt-1 bg-corail-pale text-marine">Simulé : vraies données, réponses sans IA</p>
            </div>
            <button className="appui flex h-11 w-11 items-center justify-center rounded-full bg-fond-2" onClick={fermer} aria-label="Fermer l'assistant"><X aria-hidden size={20} /></button>
          </header>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
            {echanges.length === 0 && (
              <ul className="space-y-2">
                {EXEMPLES.map((q) => <li key={q}><button className="appui w-full rounded-[18px] bg-fond-2 p-3 text-left font-semibold" onClick={() => demander(q)}>{q}</button></li>)}
              </ul>
            )}
            {echanges.map((e, k) => (
              <div key={k} className="space-y-2">
                <p className="ml-auto w-fit max-w-[85%] rounded-[18px] bg-marine px-4 py-2.5 text-white">{e.question}</p>
                {e.reponse === null ? <p className="w-fit rounded-[18px] bg-fond-2 px-4 py-3" aria-label="Réponse en cours"><span className="flex gap-1.5"><span className="point-attente" /><span className="point-attente" /><span className="point-attente" /></span></p> : (
                  <div className="w-fit max-w-[92%] rounded-[18px] bg-fond-2 px-4 py-3">
                    <p className="font-semibold">{e.reponse.texte}</p>
                    {e.reponse.lignes.length > 0 && (
                      <ul className="mt-2 space-y-1.5">
                        {e.reponse.lignes.map((l, n) => <li key={n}>{l.incidentId ? <button className="text-left underline underline-offset-2" onClick={() => { onIncident(l.incidentId!); setOuvert(false); }}>{l.libelle}</button> : l.libelle}</li>)}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            ))}
            <div ref={fin} />
          </div>
          <form className="flex gap-2 border-t border-bordure p-3" onSubmit={(e) => { e.preventDefault(); demander(question); }}>
            <input ref={champ} className="champ" value={question} maxLength={300} onChange={(e) => setQuestion(e.target.value)} aria-label="Votre question" placeholder="Votre question" />
            <button className="bouton-principal h-[52px] w-[52px] shrink-0 p-0" disabled={!question.trim() || attente} aria-label="Envoyer la question"><ArrowUp aria-hidden size={22} /></button>
          </form>
        </section>
      )}
    </>
  );
}
