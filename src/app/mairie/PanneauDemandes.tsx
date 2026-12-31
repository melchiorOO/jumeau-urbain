"use client";
// Demandes : importer celles que la mairie a déjà, puis les lire par type, par priorité ou à vérifier.
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { couleurGravite, couleurScore, libelleScore } from "@/client/couleurs";
import { iconeDe } from "@/composants/icones-categories";
import { Segments } from "@/composants/mouvement/Segments";
import { estOuvert } from "@/domaine/statuts";
import { typePrecis } from "@/domaine/types-incident";
import { ImportDemandes } from "./ImportDemandes";
import { PanneauAVerifier } from "./PanneauAVerifier";

type Tri = "type" | "priorite" | "verifier";
const GROUPE_COURT = 8; // au-delà, un groupe se déplie

export function PanneauDemandes({ incidents, onIncident, onChange }: { incidents: IncidentVueAgent[]; onIncident: (id: string) => void; onChange: () => void }) {
  const [tri, setTri] = useState<Tri>("type");
  const [deplies, setDeplies] = useState<ReadonlySet<string>>(new Set());
  // Trié par priorité d'abord : les groupes sortent donc dans l'ordre de leur incident le plus urgent.
  const ouverts = incidents.filter((i) => estOuvert(i.statut)).sort((a, b) => b.score - a.score);
  const groupes = new Map<string, IncidentVueAgent[]>();
  for (const i of ouverts) {
    const cle = tri === "type" ? typePrecis(i) : libelleScore(i.score);
    groupes.set(cle, [...(groupes.get(cle) ?? []), i]);
  }
  return (
    <div className="space-y-5 p-4">
      <h1 className="text-2xl">Demandes</h1>
      <ImportDemandes onImporte={onChange} />
      <Segments libelle="Classer" valeur={tri} onChange={setTri} options={[{ valeur: "type", libelle: "Par type" }, { valeur: "priorite", libelle: "Par priorité" }, { valeur: "verifier", libelle: "À vérifier" }] as const} />
      {tri === "verifier" && <PanneauAVerifier incidents={incidents} onIncident={onIncident} />}
      {tri !== "verifier" && ouverts.length === 0 && <p>Aucun problème ouvert.</p>}
      {tri !== "verifier" && [...groupes].map(([nom, liste]) => (
        <section key={nom} aria-label={nom}>
          <h2 className="flex items-baseline justify-between gap-3 text-lg">{nom} <span className="chiffres text-base">{liste.length}</span></h2>
          <ul className="mt-1">
            {(deplies.has(nom) ? liste : liste.slice(0, GROUPE_COURT)).map((i) => {
              const Icone = iconeDe(i.categorie);
              return (
                <li key={i.id}>
                  <button className="flex w-full items-center gap-3 rounded-[12px] p-2 text-left transition-colors hover:bg-fond-2" onClick={() => onIncident(i.id)}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white" style={{ background: couleurGravite(i.gravite) }}><Icone aria-hidden size={19} strokeWidth={2.2} /></span>
                    <span className="min-w-0 flex-1 truncate"><span className="font-semibold">{i.description}</span>{i.nbSignalements > 1 && <span className="text-sm text-texte-2"> · {i.nbSignalements} demandes</span>}</span>
                    <span className="chiffres shrink-0 text-lg font-bold" style={{ color: couleurScore(i.score) }} title="Priorité sur 100">{i.score}</span>
                    <ChevronRight aria-hidden size={16} className="shrink-0" />
                  </button>
                </li>
              );
            })}
          </ul>
          {liste.length > GROUPE_COURT && !deplies.has(nom) && <button className="bouton-discret" onClick={() => setDeplies((s) => new Set(s).add(nom))}>Voir les {liste.length}</button>}
        </section>
      ))}
    </div>
  );
}
