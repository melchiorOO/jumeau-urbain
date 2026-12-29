"use client";
// Panneau « Jumeau » : couches, filtres, chiffres clés, liste triée par priorité.
import { AlertTriangle } from "lucide-react";
import type { Couches } from "@/composants/carte/CarteJumeau";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { categories } from "@/domaine/categories";
import { couleurScore, ETAT } from "@/client/couleurs";

export interface Filtres {
  categorie: string;
  statut: "ouverts" | "a_verifier" | "tous";
  origine: "toutes" | "terrain" | "synthetique" | "capteur";
}
export const filtresParDefaut: Filtres = { categorie: "toutes", statut: "ouverts", origine: "toutes" };

const estOuvert = (i: IncidentVueAgent) => i.statut !== "resolu" && i.statut !== "rejete";

export function filtrer(liste: IncidentVueAgent[], f: Filtres, garderResolus = false) {
  return liste.filter((i) => {
    if (f.categorie !== "toutes" && i.categorie !== f.categorie) return false;
    if (f.origine !== "toutes" && i.origine !== f.origine) return false;
    if (i.statut === "rejete") return false;
    if (garderResolus) return true;
    if (f.statut === "ouverts") return estOuvert(i) || i.statut === "resolu"; // les résolus servent à la couche « historique »
    if (f.statut === "a_verifier") return i.statut === "a_verifier" || i.statut === "peut_etre_repare" || i.aReverifier || i.statut === "resolu";
    return true;
  });
}

const libellesCouches: [keyof Couches, string][] = [
  ["sante", "Santé des rues"],
  ["incidents", "Incidents"],
  ["chaleur", "Carte de chaleur (gravité)"],
  ["pics", "Pics 3D du danger"],
  ["equipements", "Équipements et arrêts"],
  ["zones", "Zones sensibles (50 m)"],
  ["passages", "Passages des agents"],
  ["historique", "Historique des réparations"],
];

export function PanneauJumeau(p: {
  incidents: IncidentVueAgent[];
  affiches: IncidentVueAgent[];
  couches: Couches;
  setCouches: (c: Couches) => void;
  filtres: Filtres;
  setFiltres: (f: Filtres) => void;
  vue3D: boolean;
  setVue3D: (v: boolean) => void;
  onIncident: (id: string) => void;
}) {
  const ouverts = p.incidents.filter(estOuvert);
  const dangers = ouverts.filter((i) => i.gravite >= 5);
  const g4 = ouverts.filter((i) => i.gravite === 4);
  const reverif = ouverts.filter((i) => i.aReverifier);
  const liste = p.affiches.filter(estOuvert).sort((a, b) => b.score - a.score);

  return (
    <div className="space-y-5 p-4">
      <h1 className="text-xl">Jumeau numérique</h1>
      {dangers.length > 0 && (
        <div role="alert" className="space-y-1 rounded-[10px] bg-danger p-3 text-white">
          <p className="flex items-center gap-2 font-semibold"><AlertTriangle aria-hidden size={18} /> {dangers.length} danger{dangers.length > 1 ? "s" : ""} immédiat{dangers.length > 1 ? "s" : ""} : astreinte alertée (simulé)</p>
          <ul className="text-sm">
            {dangers.map((d) => (
              <li key={d.id}><button className="underline underline-offset-2" onClick={() => p.onIncident(d.id)}>{d.description}</button></li>
            ))}
          </ul>
        </div>
      )}
      <dl className="grid grid-cols-3 gap-2 text-center">
        <Chiffre valeur={ouverts.length} libelle="ouverts" />
        <Chiffre valeur={g4.length} libelle="gravité 4" couleur={ETAT.danger} />
        <Chiffre valeur={reverif.length} libelle="à revérifier" couleur={ETAT.attention} />
      </dl>

      <fieldset className="space-y-1">
        <legend className="mb-1 font-semibold">Couches</legend>
        {libellesCouches.map(([cle, libelle]) => (
          <label key={cle} className="flex items-center gap-2 py-0.5">
            <input type="checkbox" className="h-4 w-4 accent-marine" checked={p.couches[cle]} onChange={(e) => p.setCouches({ ...p.couches, [cle]: e.target.checked })} />
            {libelle}
          </label>
        ))}
        <label className="flex items-center gap-2 py-0.5">
          <input type="checkbox" className="h-4 w-4 accent-marine" checked={p.vue3D} onChange={(e) => p.setVue3D(e.target.checked)} />
          Vue 3D (plus légère en 2D sur petit téléphone)
        </label>
      </fieldset>

      <div className="space-y-2">
        <p className="font-semibold">Filtres</p>
        <select className="champ py-2" value={p.filtres.categorie} onChange={(e) => p.setFiltres({ ...p.filtres, categorie: e.target.value })} aria-label="Catégorie">
          <option value="toutes">Toutes les catégories</option>
          {categories.map((c) => <option key={c.code} value={c.code}>{c.court}</option>)}
          <option value="a_classer">À classer</option>
        </select>
        <div className="grid grid-cols-2 gap-2">
          <select className="champ py-2" value={p.filtres.statut} onChange={(e) => p.setFiltres({ ...p.filtres, statut: e.target.value as Filtres["statut"] })} aria-label="Statut">
            <option value="ouverts">Ouverts</option>
            <option value="a_verifier">À vérifier</option>
            <option value="tous">Tous</option>
          </select>
          <select className="champ py-2" value={p.filtres.origine} onChange={(e) => p.setFiltres({ ...p.filtres, origine: e.target.value as Filtres["origine"] })} aria-label="Origine des données">
            <option value="toutes">Toutes origines</option>
            <option value="terrain">Terrain (réel)</option>
            <option value="synthetique">Synthétique (démo)</option>
            <option value="capteur">Capteur</option>
          </select>
        </div>
      </div>

      <Legende />

      <section aria-labelledby="t-liste">
        <h2 id="t-liste" className="mb-2 text-base">Par priorité ({liste.length})</h2>
        <ul className="divide-y divide-bordure">
          {liste.slice(0, 60).map((i) => (
            <li key={i.id}>
              <button className="flex w-full items-center gap-3 py-2 text-left hover:bg-marine-pale" onClick={() => p.onIncident(i.id)}>
                <span className="w-10 shrink-0 rounded-full py-0.5 text-center text-sm font-bold text-white" style={{ background: couleurScore(i.score) }}>{i.score}</span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{i.description}</span>
                  <span className="block truncate text-sm text-texte-2">{i.libelleCategorie} · gravité {i.gravite} · {i.fraicheur}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {liste.length > 60 && <p className="pt-2 text-sm text-texte-2">… et {liste.length - 60} autres.</p>}
      </section>
    </div>
  );
}

function Chiffre({ valeur, libelle, couleur }: { valeur: number; libelle: string; couleur?: string }) {
  return (
    <div className="rounded-[10px] bg-fond-2 p-2">
      <dd className="text-2xl font-bold" style={{ color: couleur }}>{valeur}</dd>
      <dt className="text-xs text-texte-2">{libelle}</dt>
    </div>
  );
}

function Legende() {
  const ligne = (c: string, t: string, epais = true) => (
    <li className="flex items-center gap-2"><span className="inline-block w-6 rounded" style={{ background: c, height: epais ? 5 : 2, opacity: epais ? 1 : 0.5 }} />{t}</li>
  );
  return (
    <section aria-labelledby="t-legende" className="rounded-[10px] bg-fond-2 p-3 text-sm">
      <h2 id="t-legende" className="mb-1 text-sm">Légende</h2>
      <ul className="space-y-1">
        {ligne(ETAT.correct, "Rue en bon état (santé ≥ 80)")}
        {ligne(ETAT.attention, "Rue à surveiller (50 à 79)")}
        {ligne(ETAT.danger, "Rue dégradée (moins de 50)")}
        {ligne(ETAT.nonObserve, "Non observée : aucune donnée, ce n'est pas « bon état »", false)}
        <li className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-full border-2 border-white" style={{ background: ETAT.danger }} />Incident gravité 4-5 (le chiffre s&apos;affiche en zoomant)</li>
        <li className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-full border-2" style={{ borderColor: ETAT.attention }} />Contour orange : à vérifier</li>
      </ul>
      <p className="mt-2 text-xs text-texte-2">Santé : indice de l&apos;équipe, pas une mesure officielle de la chaussée. Cliquez sur une rue pour voir le calcul.</p>
    </section>
  );
}
