"use client";
// Panneau « Jumeau » : des statistiques, rien d'autre. Les filtres sont sur la carte.
import type { IncidentVueAgent } from "@/client/useJumeau";
import { categorie as infoCategorie } from "@/domaine/categories";
import { estOuvert } from "@/domaine/statuts";
import { ETAT } from "@/client/couleurs";
import { iconeDe } from "@/composants/icones-categories";
import { ChiffreAnime } from "@/composants/mouvement/ChiffreAnime";
import { aVerifier, libellesFiltre, type Filtre } from "./filtres";

export function PanneauJumeau({ incidents, affiches, filtre }: { incidents: IncidentVueAgent[]; affiches: IncidentVueAgent[]; filtre: Filtre }) {
  const ouverts = incidents.filter((i) => estOuvert(i.statut));
  const parCategorie = [...new Set(affiches.map((i) => i.categorie))]
    .map((code) => ({ code, n: affiches.filter((i) => i.categorie === code).length }))
    .sort((a, b) => b.n - a.n);
  const max = Math.max(1, ...parCategorie.map((c) => c.n));

  return (
    <div className="space-y-6 p-4">
      <h1 className="text-2xl">Jumeau numérique</h1>
      <dl className="grid grid-cols-2 gap-2">
        <Chiffre valeur={ouverts.length} libelle="Ouverts" />
        <Chiffre valeur={ouverts.filter((i) => i.gravite >= 4).length} libelle="Graves (4 ou 5)" couleur={ETAT.danger} />
        <Chiffre valeur={ouverts.filter(aVerifier).length} libelle="À vérifier" couleur={ETAT.attention} />
        <Chiffre valeur={incidents.filter((i) => i.statut === "resolu").length} libelle="Réparés" couleur={ETAT.correct} />
      </dl>
      <section aria-labelledby="t-repartition">
        <h2 id="t-repartition" className="mb-3 text-base">Par catégorie : {libellesFiltre.find((f) => f.valeur === filtre)!.libelle.toLowerCase()}</h2>
        {parCategorie.length === 0 && <p>Aucun incident.</p>}
        <ul className="space-y-3">
          {parCategorie.map(({ code, n }) => {
            const Icone = iconeDe(code);
            return (
              <li key={code} className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-x-3 gap-y-1">
                <Icone aria-hidden size={20} />
                <span className="font-semibold">{infoCategorie(code)?.court ?? "À classer"}</span>
                <span className="chiffres font-bold">{n}</span>
                <span aria-hidden className="col-span-2 col-start-2 h-2 overflow-hidden rounded-full bg-fond-2"><span className="block h-full origin-left rounded-full bg-corail transition-transform duration-500 ease-[var(--courbe-douce)]" style={{ transform: `scaleX(${n / max})` }} /></span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Chiffre({ valeur, libelle, couleur }: { valeur: number; libelle: string; couleur?: string }) {
  return (
    <div className="rounded-[18px] bg-fond-2 px-4 py-3">
      <dd className="text-4xl font-bold" style={{ color: couleur }}><ChiffreAnime valeur={valeur} /></dd>
      <dt className="font-semibold">{libelle}</dt>
    </div>
  );
}
