"use client";
// Panneau « Jumeau » : alertes, chiffres clés, couches en pastilles, filtres, liste par priorité.
import { AlertTriangle, ChevronRight } from "lucide-react";
import type { Couches } from "@/composants/carte/CarteJumeau";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { categories } from "@/domaine/categories";
import { couleurGravite, couleurScore, ETAT } from "@/client/couleurs";
import { iconeDe } from "@/composants/icones-categories";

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
  ["chaleur", "Chaleur"],
  ["incidents", "Incidents"],
  ["sante", "État des rues"],
  ["equipements", "Équipements"],
  ["zones", "Zones sensibles"],
  ["passages", "Passages"],
  ["historique", "Réparations"],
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
  const pastille = (actif: boolean) => `etiquette cursor-pointer border px-3 py-1.5 text-sm transition-colors ${actif ? "border-marine bg-marine text-white" : "border-bordure bg-white text-texte hover:bg-fond-2"}`;

  return (
    <div className="space-y-5 p-4">
      <h1 className="text-2xl">Jumeau numérique</h1>
      {dangers.length > 0 && (
        <div role="alert" className="rounded-[18px] border border-danger/20 bg-[#fdecea] p-3">
          <p className="flex items-center gap-2 font-bold text-danger"><AlertTriangle aria-hidden size={18} /> {dangers.length} danger{dangers.length > 1 ? "s" : ""} immédiat{dangers.length > 1 ? "s" : ""} · astreinte alertée (simulé)</p>
          <ul className="mt-1 space-y-0.5 text-sm">
            {dangers.map((d) => (
              <li key={d.id}><button className="font-semibold text-titre underline-offset-2 hover:underline" onClick={() => p.onIncident(d.id)}>{d.description}</button></li>
            ))}
          </ul>
        </div>
      )}
      <dl className="grid grid-cols-3 gap-2">
        <Chiffre valeur={ouverts.length} libelle="ouverts" />
        <Chiffre valeur={g4.length} libelle="gravité 4" couleur={ETAT.danger} />
        <Chiffre valeur={reverif.length} libelle="à revérifier" couleur={ETAT.attention} />
      </dl>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-texte-2">Afficher</legend>
        <div className="flex flex-wrap gap-1.5">
          {libellesCouches.map(([cle, libelle]) => (
            <label key={cle} className={pastille(p.couches[cle])}>
              <input type="checkbox" className="sr-only" checked={p.couches[cle]} onChange={(e) => p.setCouches({ ...p.couches, [cle]: e.target.checked })} />
              {libelle}
            </label>
          ))}
          <label className={pastille(p.vue3D)}>
            <input type="checkbox" className="sr-only" checked={p.vue3D} onChange={(e) => p.setVue3D(e.target.checked)} />
            Vue 3D
          </label>
        </div>
      </fieldset>

      <div className="space-y-2">
        <div role="radiogroup" aria-label="Statut" className="grid grid-cols-3 gap-1 rounded-full bg-fond-2 p-1 text-sm font-semibold">
          {([["ouverts", "Ouverts"], ["a_verifier", "À vérifier"], ["tous", "Tous"]] as const).map(([v, l]) => (
            <button key={v} role="radio" aria-checked={p.filtres.statut === v} className={`rounded-full py-1.5 transition-colors ${p.filtres.statut === v ? "bg-white text-titre shadow-legere" : "text-texte-2"}`} onClick={() => p.setFiltres({ ...p.filtres, statut: v })}>{l}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select className="champ py-2 text-sm" value={p.filtres.categorie} onChange={(e) => p.setFiltres({ ...p.filtres, categorie: e.target.value })} aria-label="Catégorie">
            <option value="toutes">Tous les types</option>
            {categories.map((c) => <option key={c.code} value={c.code}>{c.court}</option>)}
            <option value="a_classer">À classer</option>
          </select>
          <select className="champ py-2 text-sm" value={p.filtres.origine} onChange={(e) => p.setFiltres({ ...p.filtres, origine: e.target.value as Filtres["origine"] })} aria-label="Origine des données">
            <option value="toutes">Toutes origines</option>
            <option value="terrain">Terrain (réel)</option>
            <option value="synthetique">Démo (inventé)</option>
            <option value="capteur">Capteur</option>
          </select>
        </div>
      </div>

      <section aria-labelledby="t-liste">
        <h2 id="t-liste" className="mb-2 text-base">Par priorité <span className="font-normal text-texte-2">({liste.length})</span></h2>
        <ul className="space-y-1">
          {liste.slice(0, 60).map((i) => {
            const Icone = iconeDe(i.categorie);
            return (
              <li key={i.id}>
                <button className="group flex w-full items-center gap-3 rounded-[14px] p-2 text-left transition-colors hover:bg-fond-2" onClick={() => p.onIncident(i.id)}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-legere" style={{ background: couleurGravite(i.gravite) }}><Icone aria-hidden size={18} strokeWidth={2.2} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{i.description}</span>
                    <span className="block truncate text-sm text-texte-2">{i.libelleCategorie} · gravité {i.gravite} · {i.fraicheur}</span>
                  </span>
                  <span className="chiffres shrink-0 text-sm font-bold" style={{ color: couleurScore(i.score) }}>{i.score}</span>
                  <ChevronRight aria-hidden size={16} className="shrink-0 text-texte-2 transition-transform group-hover:translate-x-0.5" />
                </button>
              </li>
            );
          })}
        </ul>
        {liste.length > 60 && <p className="pt-2 text-sm text-texte-2">… et {liste.length - 60} autres.</p>}
      </section>

      <Legende />
    </div>
  );
}

function Chiffre({ valeur, libelle, couleur }: { valeur: number; libelle: string; couleur?: string }) {
  return (
    <div className="rounded-[16px] bg-fond-2 px-3 py-2.5">
      <dd className="chiffres text-2xl font-bold" style={{ color: couleur }}>{valeur}</dd>
      <dt className="text-xs text-texte-2">{libelle}</dt>
    </div>
  );
}

function Legende() {
  const ligne = (c: string, t: string) => (
    <li className="flex items-center gap-2"><span className="inline-block h-1.5 w-6 rounded-full" style={{ background: c }} />{t}</li>
  );
  return (
    <details className="rounded-[16px] bg-fond-2 p-3 text-sm">
      <summary className="cursor-pointer font-semibold">Légende</summary>
      <ul className="mt-2 space-y-1">
        <li className="flex items-center gap-2"><span className="inline-block h-4 w-6 rounded-full bg-gradient-to-r from-[#a0dc3c] via-[#ffd60a] to-[#ff453a]" />Chaleur : où le danger se concentre</li>
        <li className="flex items-center gap-2"><span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-white shadow-legere" style={{ background: ETAT.danger }} />Épingle : type (icône) et urgence (couleur, gravité écrite en zoomant)</li>
        <li className="flex items-center gap-2"><span className="inline-block h-3.5 w-3.5 rounded-full border-2" style={{ borderColor: ETAT.attention }} />Anneau orange : à vérifier</li>
        {ligne(ETAT.attention, "Rue à surveiller (santé 50 à 79)")}
        {ligne(ETAT.danger, "Rue dégradée (moins de 50)")}
      </ul>
      <p className="mt-2 text-xs text-texte-2">Les rues en bon état restent discrètes. Santé : indice de l&apos;équipe, pas une mesure officielle. Cliquez sur une rue pour voir le calcul.</p>
    </details>
  );
}
