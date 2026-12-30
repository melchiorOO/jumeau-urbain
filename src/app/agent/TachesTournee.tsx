"use client";
// La tournée en cours : le titre de chaque arrêt et un rond à cocher dès que c'est fait.
// La fiche ne s'ouvre qu'une fois sur place (arrivée en navigation, GPS proche, ou « Je suis sur place »).
import { useState } from "react";
import { Check, FileText, MapPin } from "lucide-react";
import { toast } from "sonner";
import { terminerTournee, validerTache } from "@/client/tournee";
import { lancerEclat } from "@/client/eclat";
import { estOuvert } from "@/domaine/statuts";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { Tournee } from "@/composants/EditeurTournee";

interface Props {
  tournee: Tournee;
  arrets: IncidentVueAgent[];
  surPlace: ReadonlySet<string>;
  onSurPlace: (id: string) => void;
  onIncident: (id: string) => void;
  onChange: () => void;
  onTerminee: () => void;
}

export function TachesTournee({ tournee, arrets, surPlace, onSurPlace, onIncident, onChange, onTerminee }: Props) {
  const [occupe, setOccupe] = useState(false);
  const prochain = arrets.find((i) => estOuvert(i.statut));
  const faites = arrets.filter((i) => !estOuvert(i.statut)).length;

  async function tenter(action: () => Promise<unknown>) {
    setOccupe(true);
    try {
      await action();
      onChange();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setOccupe(false);
    }
  }
  const terminer = () => tenter(async () => {
    await terminerTournee(tournee.id);
    const restantes = arrets.length - faites;
    toast.success(restantes ? `Tournée terminée. ${restantes} tâche${restantes > 1 ? "s" : ""} non faite${restantes > 1 ? "s" : ""}, toujours ouverte${restantes > 1 ? "s" : ""}.` : "Tournée terminée, tout est fait.");
    onTerminee();
  });

  return (
    <div className="space-y-4">
      <ol className="space-y-2" aria-label="Tâches de la tournée">
        {arrets.map((i, k) => {
          const fait = !estOuvert(i.statut);
          const arrive = surPlace.has(i.id);
          const nom = i.titre ?? i.description;
          return (
            <li key={i.id} className={`rounded-[18px] p-3 ${i.id === prochain?.id ? "bg-fond-2" : ""}`}>
              <div className="flex items-center gap-3">
                <span aria-hidden className="chiffres w-6 shrink-0 text-center text-lg font-bold">{k + 1}</span>
                <span className={`min-w-0 flex-1 text-xl leading-snug font-semibold ${fait ? "text-texte-2 line-through" : ""}`}>{nom}</span>
                <button
                  className={`appui flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 ${fait ? "border-correct bg-correct text-white" : "border-marine/30 bg-white text-marine/30 hover:border-marine hover:text-marine"}`}
                  onClick={(e) => { if (!fait) lancerEclat(e); tenter(() => validerTache(tournee.id, i.id, !fait)); }}
                  disabled={occupe}
                  aria-pressed={fait}
                  aria-label={`${nom} : ${fait ? "fait, toucher pour annuler" : "valider la tâche"}`}
                >
                  <Check aria-hidden size={26} strokeWidth={2.8} />
                </button>
              </div>
              {!fait && (arrive || i.id === prochain?.id) && (
                <button className="bouton-secondaire mt-3 min-h-12 w-full bg-white" onClick={() => { onSurPlace(i.id); onIncident(i.id); }}>
                  {arrive ? <><FileText aria-hidden size={18} /> Ouvrir la fiche</> : <><MapPin aria-hidden size={18} /> Je suis sur place</>}
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <button className={`${prochain ? "bouton-secondaire" : "bouton-principal"} min-h-14 w-full`} onClick={terminer} disabled={occupe}>Terminer ma tournée</button>
    </div>
  );
}
