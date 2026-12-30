"use client";
// Calendrier de chaleur : une case par jour, plus foncée quand il y a eu plus d'actions
// (idée : beUI heat-calendar, réécrite sans bibliothèque). Un appui choisit le jour, un second l'enlève.
import { useMemo } from "react";

const SEMAINES = 26;
const NUANCES = ["#f1e8dd", "#c7e7ff", "#8fd0ff", "#3f7fb0", "#4a2a1a"];
const JOURS_COURTS = ["L", "", "M", "", "V", "", ""];

/** Date locale au format AAAA-MM-JJ (le calendrier suit les jours de la mairie, pas l'UTC). */
export function jourLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function CalendrierChaleur({ dates, choisi, onChoix, maintenant }: { dates: string[]; choisi: string | null; onChoix: (jour: string | null) => void; maintenant: Date }) {
  const { semaines, max } = useMemo(() => {
    const parJour = new Map<string, number>();
    for (const d of dates) {
      const j = jourLocal(new Date(d));
      parJour.set(j, (parJour.get(j) ?? 0) + 1);
    }
    // On part du lundi de la semaine en cours, puis on remonte.
    const lundi = new Date(maintenant);
    lundi.setHours(12, 0, 0, 0);
    lundi.setDate(lundi.getDate() - ((lundi.getDay() + 6) % 7) - (SEMAINES - 1) * 7);
    const s: { jour: string; n: number; futur: boolean }[][] = [];
    for (let w = 0; w < SEMAINES; w++) {
      const col = [];
      for (let k = 0; k < 7; k++) {
        const d = new Date(lundi);
        d.setDate(lundi.getDate() + w * 7 + k);
        const jour = jourLocal(d);
        col.push({ jour, n: parJour.get(jour) ?? 0, futur: d > maintenant });
      }
      s.push(col);
    }
    return { semaines: s, max: Math.max(1, ...parJour.values()) };
  }, [dates, maintenant]);

  const nuance = (n: number) => (n === 0 ? NUANCES[0] : NUANCES[Math.min(4, 1 + Math.floor(((n - 1) / max) * 4))]);
  const mois = (jour: string) => new Date(`${jour}T12:00:00`).toLocaleDateString("fr-FR", { month: "short" });

  return (
    <figure className="mt-5" aria-label="Actions par jour sur six mois">
      <div className="flex gap-2 overflow-x-auto pb-1">
        <div aria-hidden className="grid shrink-0 grid-rows-7 gap-[3px] pt-5 text-[10px] leading-[13px] text-texte-2">
          {JOURS_COURTS.map((j, i) => <span key={i}>{j}</span>)}
        </div>
        <div className="flex gap-[3px]">
          {semaines.map((col, w) => (
            <div key={w} className="grid grid-rows-[16px_repeat(7,13px)] gap-[3px]">
              <span aria-hidden className="text-[10px] leading-4 text-texte-2">{col[0].jour.slice(8) <= "07" ? mois(col[0].jour) : ""}</span>
              {col.map((c) => (
                <button
                  key={c.jour}
                  disabled={c.futur}
                  onClick={() => onChoix(choisi === c.jour ? null : c.jour)}
                  aria-pressed={choisi === c.jour}
                  aria-label={`${new Date(`${c.jour}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} : ${c.n} action${c.n > 1 ? "s" : ""}`}
                  title={`${c.n} action${c.n > 1 ? "s" : ""}`}
                  className={`h-[13px] w-[13px] rounded-[4px] transition-[scale,box-shadow] duration-200 hover:scale-125 disabled:invisible ${choisi === c.jour ? "ring-2 ring-marine ring-offset-1" : ""}`}
                  style={{ background: nuance(c.n) }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-1 flex items-center justify-end gap-1 text-[10px] text-texte-2">
        moins {NUANCES.map((c) => <span key={c} className="h-[10px] w-[10px] rounded-[3px]" style={{ background: c }} />)} plus
      </figcaption>
    </figure>
  );
}
