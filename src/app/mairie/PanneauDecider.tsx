"use client";
// « Décider » : trois échelles de temps. Chaque proposition a une raison et trois boutons.
import { useCallback, useEffect, useState } from "react";
import { Sparkles, Check, Pencil, X, CalendarDays, CalendarRange, Sun } from "lucide-react";
import { appeler } from "@/client/api";
import { EditeurTournee, type Tournee } from "@/composants/EditeurTournee";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { traceDe } from "@/composants/EditeurTournee";

interface Proposition {
  id: string;
  incidentId: string;
  titre: string;
  raison: string;
  action: string;
  estimation: boolean;
}
interface Donnees {
  alertes: { incidentId: string; titre: string; raison: string }[];
  semaine: Proposition[];
  annee: Proposition[];
  decisions: { objetType: string; objetId: string; choix: string; date: string; raison: string | null }[];
}

export function PanneauDecider({ incidents, onIncident, onTrace }: { incidents: IncidentVueAgent[]; onIncident: (id: string) => void; onTrace: (t: ReturnType<typeof traceDe> | null) => void }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [tournee, setTournee] = useState<Tournee | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const charger = useCallback(() => appeler<Donnees>("/api/decisions").then(setD).catch((e) => setErreur(e.message)), []);
  useEffect(() => {
    charger();
  }, [charger]);

  async function proposer() {
    setOccupe(true);
    setErreur(null);
    try {
      const r = await appeler<{ id: string }>("/api/tournees", { method: "POST", json: { equipe: "Équipe 1", heureDebut: "08:00", dureeMin: 240 } });
      setTournee(await appeler<Tournee>(`/api/tournees/${r.id}`));
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setOccupe(false);
    }
  }

  async function decider(type: string, p: Proposition, choix: "accepte" | "modifie" | "refuse") {
    const raison = choix === "accepte" ? null : window.prompt(choix === "modifie" ? "Qu'est-ce qui change ?" : "Pourquoi refuser ? (facultatif)") ?? null;
    await appeler("/api/decisions", { method: "POST", json: { objetType: type, objetId: p.id, choix, raison, proposition: p } });
    charger();
  }
  const dejaDecide = (id: string) => d?.decisions.find((x) => x.objetId === id);

  return (
    <div className="space-y-6 p-4">
      <h1 className="text-xl">Décider</h1>
      <p className="text-sm text-texte-2">Le code propose et explique, l&apos;humain décide. Chaque choix est gardé (proposition, décision, raison).</p>
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}

      <section aria-labelledby="t-auj" className="space-y-3">
        <h2 id="t-auj" className="flex items-center gap-2 text-lg"><Sun aria-hidden size={20} className="text-dore" /> Aujourd&apos;hui</h2>
        {d?.alertes.map((a) => (
          <p key={a.incidentId} className="rounded-[10px] bg-danger p-2 text-sm text-white">
            <button className="font-semibold underline" onClick={() => onIncident(a.incidentId)}>{a.titre}</button> : {a.raison}
          </p>
        ))}
        {!tournee ? (
          <button className="bouton-principal w-full" onClick={proposer} disabled={occupe}>
            <Sparkles aria-hidden /> {occupe ? "Calcul de la tournée…" : "Proposer la tournée du jour"}
          </button>
        ) : (
          <>
            <p className="text-sm text-texte-2">Équipe 1, départ 08:00, 4 h disponibles. Dépôt : centre-ville (hypothèse, à remplacer par le centre technique).</p>
            <EditeurTournee tournee={tournee} incidents={incidents} onChange={setTournee} onIncident={onIncident} onTrace={onTrace} />
            <button className="bouton-discret w-full" onClick={() => { setTournee(null); onTrace(null); }}>Nouvelle proposition</button>
          </>
        )}
      </section>

      <Colonne titre="Cette semaine" icone={<CalendarDays aria-hidden size={20} className="text-attention" />} vide="Aucune aggravation mesurée (au moins 3 observations par incident)." propositions={d?.semaine} type="aggravation" decider={decider} dejaDecide={dejaDecide} onIncident={onIncident} />
      <Colonne titre="Cette année" icone={<CalendarRange aria-hidden size={20} className="text-marine" />} vide="Aucune panne répétée ni gaspillage repéré." propositions={d?.annee} type="annee" decider={decider} dejaDecide={dejaDecide} onIncident={onIncident} />

      {d && d.decisions.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-marine">Journal des décisions ({d.decisions.length})</summary>
          <ul className="mt-2 space-y-1">
            {d.decisions.map((x, k) => (
              <li key={k}>{new Date(x.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })} · {x.objetType} · <strong>{libelleChoix[x.choix] ?? x.choix}</strong>{x.raison ? ` : ${x.raison}` : ""}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

const libelleChoix: Record<string, string> = { accepte: "accepté", modifie: "modifié", refuse: "refusé" };

function Colonne({ titre, icone, vide, propositions, type, decider, dejaDecide, onIncident }: {
  titre: string;
  icone: React.ReactNode;
  vide: string;
  propositions?: Proposition[];
  type: string;
  decider: (type: string, p: Proposition, c: "accepte" | "modifie" | "refuse") => void;
  dejaDecide: (id: string) => { choix: string } | undefined;
  onIncident: (id: string) => void;
}) {
  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-lg">{icone} {titre}</h2>
      {!propositions && <p className="text-texte-2">Chargement…</p>}
      {propositions?.length === 0 && <p className="rounded-[10px] bg-fond-2 p-3 text-sm text-texte-2">{vide}</p>}
      <ul className="space-y-2">
        {propositions?.map((p) => {
          const fait = dejaDecide(p.id);
          const t = type === "annee" ? (p.id.startsWith("energie") ? "energie" : "refection") : type;
          return (
            <li key={p.id} className="carte space-y-2 p-3">
              <button className="text-left font-semibold hover:underline" onClick={() => onIncident(p.incidentId)}>{p.titre}</button>
              <p className="text-sm">{p.raison}</p>
              <p className="text-sm font-semibold text-marine">{p.action}{p.estimation && <span className="etiquette ml-2 bg-[#fdf3ea] text-[#7a3f06]">estimation</span>}</p>
              {fait ? (
                <p className="text-sm text-texte-2">Décision : {libelleChoix[fait.choix] ?? fait.choix}</p>
              ) : (
                <div className="flex flex-wrap gap-1">
                  <button className="bouton-principal px-3 py-1.5 text-sm" onClick={() => decider(t, p, "accepte")}><Check aria-hidden size={16} /> Accepter</button>
                  <button className="bouton-secondaire px-3 py-1.5 text-sm" onClick={() => decider(t, p, "modifie")}><Pencil aria-hidden size={16} /> Modifier</button>
                  <button className="bouton-discret px-3 py-1.5 text-sm" onClick={() => decider(t, p, "refuse")}><X aria-hidden size={16} /> Refuser</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
