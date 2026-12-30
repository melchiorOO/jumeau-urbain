"use client";
// La branche d'un agent : ses missions récurrentes, ses sept prochains jours, et ce que la mairie saisit.
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { appeler } from "@/client/api";
import { activitesDuJour, creneauxLibres, dateIso, heureLue, jourIso, JOURS, type Activite, type AgentAvecActivites } from "@/domaine/emploi-du-temps";
import { ChoixJours, FormulaireActivite } from "./FormulaireActivite";

const heures = (x: { debut: string; fin: string }) => `${heureLue(x.debut)} à ${heureLue(x.fin)}`;
const dateLongue = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

export function FicheAgent({ agent, onChange }: { agent: AgentAvecActivites; onChange: () => void }) {
  const [semaine] = useState(() => {
    const d = new Date();
    return Array.from({ length: 7 }, (_, k) => dateIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + k)));
  });
  const [horaires, setHoraires] = useState(agent.horaires);
  const change = JSON.stringify(horaires) !== JSON.stringify(agent.horaires);
  const recurrentes = agent.activites.filter((a) => a.jours);
  const ponctuelles = agent.activites.filter((a) => a.date).sort((a, b) => a.date!.localeCompare(b.date!));

  async function tenter(action: () => Promise<unknown>) {
    try {
      await action();
      onChange();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    }
  }
  const url = `/api/agents/${agent.id}`;
  const retirer = (a: Activite) => tenter(() => appeler(`${url}/activites`, { method: "DELETE", json: { id: a.id } }));

  return (
    <div className="grid gap-6 rounded-[18px] border border-bordure p-4 lg:grid-cols-2 lg:p-6">
      <div className="space-y-6">
        <section aria-labelledby="t-rec">
          <h2 id="t-rec" className="text-lg">Missions récurrentes</h2>
          <Liste vide="Aucune mission récurrente." activites={recurrentes} quand={(a) => `${a.jours!.map((j) => JOURS[j - 1]).join(", ")}, ${heures(a)}`} onRetirer={retirer} />
        </section>
        <section aria-labelledby="t-ponct">
          <h2 id="t-ponct" className="text-lg">Événements ponctuels</h2>
          <Liste vide="Aucun événement prévu." activites={ponctuelles} quand={(a) => `${dateLongue(a.date!)}, ${heures(a)}`} onRetirer={retirer} />
        </section>
        <FormulaireActivite onAjouter={(a) => tenter(() => appeler(`${url}/activites`, { method: "POST", json: a }))} />
      </div>
      <div className="space-y-6">
        <section aria-labelledby="t-edt">
          <h2 id="t-edt" className="text-lg">Emploi du temps</h2>
          <ul className="mt-2 divide-y divide-bordure">
            {semaine.map((date) => {
              const lignes = [
                ...activitesDuJour(agent, date).map((a) => ({ cle: a.id, debut: a.debut, fin: a.fin, titre: a.titre, libre: false })),
                ...creneauxLibres(agent, date).map((c) => ({ cle: c.debut, ...c, titre: "Disponible pour une tournée", libre: true })),
              ].sort((a, b) => a.debut.localeCompare(b.debut));
              return (
                <li key={date} className="grid grid-cols-[5.5rem_1fr] gap-3 py-2.5">
                  <span className="font-semibold first-letter:uppercase">{JOURS[jourIso(date) - 1]} {Number(date.slice(8))}</span>
                  {lignes.length ? (
                    <ul className="space-y-1">
                      {lignes.map((l) => (
                        <li key={l.cle} className="flex flex-wrap items-baseline gap-x-3">
                          <span className="chiffres w-[7.5rem] shrink-0">{heures(l)}</span>
                          <span className={l.libre ? "text-[#157a41]" : "font-semibold"}>{l.titre}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <span>Repos</span>}
                </li>
              );
            })}
          </ul>
        </section>
        <form
          aria-label="Horaires de travail"
          className="space-y-3 rounded-[18px] bg-fond-2 p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await tenter(() => appeler(url, { method: "PATCH", json: { horaires } }))) toast.success("Horaires enregistrés.");
          }}
        >
          <h2 className="text-lg">Horaires de travail</h2>
          <ChoixJours valeur={horaires.jours} onChange={(jours) => setHoraires({ ...horaires, jours })} />
          <div className="grid grid-cols-2 gap-2">
            <label className="font-semibold">De<input type="time" required className="champ mt-1 bg-white py-2 font-normal" value={horaires.debut} onChange={(e) => setHoraires({ ...horaires, debut: e.target.value })} /></label>
            <label className="font-semibold">À<input type="time" required className="champ mt-1 bg-white py-2 font-normal" value={horaires.fin} onChange={(e) => setHoraires({ ...horaires, fin: e.target.value })} /></label>
          </div>
          <button className="bouton-secondaire w-full bg-white" disabled={!change || !horaires.jours.length}>Enregistrer les horaires</button>
        </form>
      </div>
    </div>
  );
}

function Liste({ activites, quand, vide, onRetirer }: { activites: Activite[]; quand: (a: Activite) => string; vide: string; onRetirer: (a: Activite) => void }) {
  if (!activites.length) return <p className="mt-1">{vide}</p>;
  return (
    <ul className="mt-1 divide-y divide-bordure">
      {activites.map((a) => (
        <li key={a.id} className="flex items-center gap-3 py-2">
          <span className="min-w-0 flex-1"><span className="block font-semibold">{a.titre}</span><span className="block first-letter:uppercase">{quand(a)}</span></span>
          <button className="bouton-discret h-11 w-11 shrink-0 p-0" onClick={() => onRetirer(a)} aria-label={`Retirer « ${a.titre} »`}><Trash2 aria-hidden size={18} /></button>
        </li>
      ))}
    </ul>
  );
}
