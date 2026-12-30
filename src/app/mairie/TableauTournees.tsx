"use client";
// Tableau de bord des tournées distribuées : qui, quel jour, où ça en est.
import { Check } from "lucide-react";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { Tournee } from "@/composants/EditeurTournee";
import { dateIso } from "@/domaine/emploi-du-temps";
import { estOuvert } from "@/domaine/statuts";

const etats: Record<string, [string, string]> = {
  proposee: ["À valider", "bg-corail-pale text-[#8a3418]"],
  validee: ["En cours", "bg-[#e5f1ff] text-[#0a5cb0]"],
  terminee: ["Terminée", "bg-[#e6f6ec] text-[#157a41]"],
};

function quand(jour: string, aujourdhui: string) {
  return jour === aujourdhui ? "Aujourd'hui" : new Date(`${jour}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
}

export function TableauTournees({ tournees, incidents, occupe, onChoisir, onToutValider }: { tournees: Tournee[]; incidents: IncidentVueAgent[]; occupe: boolean; onChoisir: (t: Tournee) => void; onToutValider: (t: Tournee[]) => void }) {
  const statuts = new Map(incidents.map((i) => [i.id, i.statut]));
  const aujourdhui = dateIso(new Date());
  const aValider = tournees.filter((t) => t.statut === "proposee" && t.actuelle.arrets.length > 0);
  const compte = (s: string) => tournees.filter((t) => t.statut === s).length;
  return (
    <section aria-labelledby="t-tableau" className="space-y-3">
      <h2 id="t-tableau" className="text-lg">Tableau de bord</h2>
      <dl className="grid grid-cols-3 gap-2">
        {Object.entries(etats).map(([s, [libelle]]) => (
          <div key={s} className="rounded-[12px] bg-fond-2 px-3 py-2"><dd className="text-2xl font-bold">{compte(s)}</dd><dt className="text-sm font-semibold">{libelle}</dt></div>
        ))}
      </dl>
      {aValider.length > 0 && <button className="bouton-secondaire w-full" disabled={occupe} onClick={() => onToutValider(aValider)}><Check aria-hidden size={18} /> Tout valider ({aValider.length})</button>}
      {tournees.length === 0 ? <p>Aucune tournée distribuée.</p> : (
        <table className="w-full text-left">
          <thead><tr className="border-b border-bordure text-sm"><th className="py-2 font-semibold">Agent</th><th className="py-2 font-semibold">Jour</th><th className="py-2 font-semibold">Faits</th><th className="py-2 font-semibold">État</th></tr></thead>
          <tbody>
            {tournees.map((t) => {
              const ids = t.actuelle.arrets.map((a) => a.incidentId);
              const faits = ids.filter((id) => !estOuvert(statuts.get(id) ?? "nouveau")).length;
              const [libelle, classe] = etats[t.statut] ?? [t.statut, "bg-fond-2"];
              return (
                <tr key={t.id} className="border-b border-bordure/70 hover:bg-fond-2">
                  <td><button className="min-h-12 w-full py-2 pr-2 text-left font-semibold underline-offset-2 hover:underline" onClick={() => onChoisir(t)}>{t.equipe}</button></td>
                  <td className="pr-2">{quand(t.jour, aujourdhui)}</td>
                  <td className="chiffres pr-2">{faits}/{ids.length}</td>
                  <td><span className={`etiquette whitespace-nowrap ${classe}`}>{libelle}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
