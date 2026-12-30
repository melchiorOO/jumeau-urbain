"use client";
// Catégories : les incidents ouverts, rangés par type précis (nid-de-poule, branche…) ou par priorité.
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { couleurGravite, couleurScore, libelleScore } from "@/client/couleurs";
import { iconeDe } from "@/composants/icones-categories";
import { Segments } from "@/composants/mouvement/Segments";
import { estOuvert } from "@/domaine/statuts";
import { typePrecis } from "@/domaine/types-incident";

type Tri = "categorie" | "priorite";

export function PanneauCategories({ incidents, onIncident }: { incidents: IncidentVueAgent[]; onIncident: (id: string) => void }) {
  const [tri, setTri] = useState<Tri>("categorie");
  // Trié par priorité d'abord : les groupes sortent donc dans l'ordre de leur incident le plus urgent.
  const ouverts = incidents.filter((i) => estOuvert(i.statut)).sort((a, b) => b.score - a.score);
  const groupes = new Map<string, IncidentVueAgent[]>();
  for (const i of ouverts) {
    const cle = tri === "categorie" ? typePrecis(i) : libelleScore(i.score);
    groupes.set(cle, [...(groupes.get(cle) ?? []), i]);
  }
  return (
    <div className="space-y-5 p-4">
      <h1 className="text-2xl">Catégories</h1>
      <Segments libelle="Classer" valeur={tri} onChange={setTri} options={[{ valeur: "categorie", libelle: "Par catégorie" }, { valeur: "priorite", libelle: "Par priorité" }] as const} />
      {ouverts.length === 0 && <p>Aucun incident ouvert.</p>}
      {[...groupes].map(([nom, liste]) => (
        <section key={nom} aria-label={nom}>
          <h2 className="flex items-baseline justify-between gap-3 text-lg">{nom} <span className="chiffres text-base">{liste.length}</span></h2>
          <ul className="mt-1">
            {liste.map((i) => {
              const Icone = iconeDe(i.categorie);
              return (
                <li key={i.id}>
                  <button className="flex w-full items-center gap-3 rounded-[12px] p-2 text-left transition-colors hover:bg-fond-2" onClick={() => onIncident(i.id)}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white" style={{ background: couleurGravite(i.gravite) }}><Icone aria-hidden size={19} strokeWidth={2.2} /></span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{i.description}</span>
                    <span className="chiffres shrink-0 text-lg font-bold" style={{ color: couleurScore(i.score) }} title="Priorité sur 100">{i.score}</span>
                    <ChevronRight aria-hidden size={16} className="shrink-0" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
