"use client";
// Fiche d'une rue : état (indice de santé et son calcul), histoire (incidents passés et ouverts).
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { SanteTroncon } from "@/domaine/jumeau";
import type { IncidentVueAgent } from "@/client/useJumeau";
import { ETAT } from "@/client/couleurs";
import { classeSante } from "@/domaine/jumeau";

interface ProprietesTroncon {
  id: string;
  nom: string | null;
  categorie_voie: string;
  longueur_m: number;
  sens_unique: number;
  voie_departementale: boolean;
}

let cacheTroncons: Promise<Map<string, ProprietesTroncon>> | null = null;
function proprietes() {
  cacheTroncons ??= fetch("/api/ville/troncons")
    .then((r) => r.json())
    .then((fc: { features: { properties: ProprietesTroncon }[] }) => new Map(fc.features.map((f) => [f.properties.id, f.properties])));
  return cacheTroncons;
}

export function FicheTroncon({ id, sante, incidents, onFermer, onIncident }: { id: string; sante: SanteTroncon | null; incidents: IncidentVueAgent[]; onFermer: () => void; onIncident: (id: string) => void }) {
  const [t, setT] = useState<ProprietesTroncon | null>(null);
  useEffect(() => {
    proprietes().then((m) => setT(m.get(id) ?? null));
  }, [id]);
  const classe = classeSante(sante?.sante ?? null);
  const couleur = { bon: ETAT.correct, moyen: ETAT.attention, mauvais: ETAT.danger, non_observe: ETAT.nonObserve }[classe];
  const tri = [...incidents].sort((a, b) => b.creeLe.localeCompare(a.creeLe));
  return (
    <article className="space-y-4 p-4" aria-labelledby="t-troncon">
      <header className="flex items-start justify-between">
        <div>
          <p className="text-sm font-semibold text-texte-2">Tronçon de rue</p>
          <h2 id="t-troncon" className="text-xl">{t?.nom ?? "Rue sans nom"}</h2>
          {t && <p className="text-sm text-texte-2">{Math.round(t.longueur_m)} m{t.sens_unique ? " · sens unique" : ""}{t.voie_departementale ? " · route départementale" : ""}</p>}
        </div>
        <button className="bouton-discret" onClick={onFermer} aria-label="Fermer"><X aria-hidden /></button>
      </header>
      <div className="rounded-[10px] bg-fond-2 p-4">
        <p className="text-sm text-texte-2">Indice de santé</p>
        <p className="text-3xl font-bold" style={{ color: couleur }}>{sante?.sante ?? "Non observé"}{sante?.sante !== null && sante && <span className="text-lg"> / 100</span>}</p>
        {!sante && <p className="mt-1 text-sm">Aucune donnée sur cette rue : on ne sait pas si elle est en bon état.</p>}
      </div>
      {sante && (
        <section aria-labelledby="t-calcul">
          <h3 id="t-calcul" className="text-base">Détail du calcul</h3>
          <table className="mt-1 w-full text-sm">
            <tbody>
              {sante.detail.map((d, k) => (
                <tr key={k} className="border-b border-bordure">
                  <td className="py-1">{d.libelle}</td>
                  <td className="py-1 text-right font-semibold">{d.points > 0 ? "+" : ""}{d.points}</td>
                </tr>
              ))}
              <tr>
                <td className="py-1 font-semibold">Résultat (borné entre 0 et 100)</td>
                <td className="py-1 text-right font-bold">{sante.sante}</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-2 text-xs text-texte-2">Indice de l&apos;équipe, pas une mesure officielle de la chaussée. Pénalités : gravité 1 = 3, 2 = 7, 3 = 15, 4 = 30, 5 = 60 ; 5 par réparation répétée du même type sur 12 mois (25 au plus).</p>
        </section>
      )}
      <section aria-labelledby="t-histoire">
        <h3 id="t-histoire" className="text-base">Histoire de la rue ({tri.length})</h3>
        <ul className="mt-1 divide-y divide-bordure text-sm">
          {tri.map((i) => (
            <li key={i.id}>
              <button className="w-full py-2 text-left hover:bg-marine-pale" onClick={() => onIncident(i.id)}>
                <span className="font-semibold">{i.description}</span>
                <span className="block text-texte-2">{new Date(i.creeLe).toLocaleDateString("fr-FR")} · {i.libelleStatut} · gravité {i.gravite}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
