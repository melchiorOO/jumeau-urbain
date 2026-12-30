"use client";
// Volet de l'agent : monte du bas sur téléphone, flotte à gauche sur iPad et ordinateur.
// Sur téléphone, on le ferme en le tirant vers le bas (skill apple-design, transitions.dev drawer-sheet) :
// il suit le doigt 1:1, résiste s'il monte, et au lâcher l'élan projeté décide s'il part ou revient.
import { useRef, type PointerEvent, type ReactNode } from "react";
import { X } from "lucide-react";

const SEUIL_DEPART_PX = 10; // le geste ne démarre qu'après 10 px, pour ne pas voler un simple appui
const PART_POUR_FERMER = 0.3; // fermé si l'arrivée projetée dépasse 30 % de la hauteur
const DECELERATION = 0.99;

/** Point d'arrivée d'un lancer (fonction de projection publiée par Apple). */
function projection(vitessePxS: number) {
  return ((vitessePxS / 1000) * DECELERATION) / (1 - DECELERATION);
}
/** Au-delà d'une borne, l'élément suit de moins en moins (élastique). */
function elastique(depassement: number, dimension: number) {
  return (depassement * dimension * 0.55) / (dimension + 0.55 * Math.abs(depassement));
}

type Geste = { y0: number; dy: number; actif: boolean; points: { y: number; t: number }[] };

export function VoletAgent({ libelle, onFermer, children }: { libelle: string; onFermer: () => void; children: ReactNode }) {
  const volet = useRef<HTMLElement>(null);
  const geste = useRef<Geste | null>(null);

  function poser(dy: number, transition: string) {
    if (!volet.current) return;
    volet.current.style.transition = transition;
    volet.current.style.translate = `0 ${dy}px`;
  }
  function bouge(e: PointerEvent<HTMLDivElement>) {
    const g = geste.current;
    if (!g) return;
    const brut = e.clientY - g.y0;
    if (!g.actif && Math.abs(brut) < SEUIL_DEPART_PX) return;
    if (!g.actif) {
      g.actif = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    g.dy = brut >= 0 ? brut : elastique(brut, volet.current?.offsetHeight ?? 400);
    g.points = [...g.points.slice(-4), { y: e.clientY, t: e.timeStamp }];
    poser(g.dy, "none");
  }
  function lache() {
    const g = geste.current;
    geste.current = null;
    if (!g?.actif) return;
    const [a, b] = [g.points[0], g.points[g.points.length - 1]];
    const vitesse = b.t > a.t ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0;
    const h = volet.current?.offsetHeight ?? 400;
    if (g.dy + projection(vitesse) > h * PART_POUR_FERMER) {
      // Il part par le même chemin, vers le bas, puis le volet se ferme vraiment.
      poser(h + 40, "translate 220ms cubic-bezier(0.22, 1, 0.36, 1)");
      setTimeout(onFermer, 200);
    } else {
      poser(0, "translate 380ms cubic-bezier(0.34, 1.36, 0.64, 1)");
    }
  }

  return (
    <section ref={volet} aria-label={libelle} className="monte absolute inset-x-2 bottom-[6.6rem] z-20 flex max-h-[64%] flex-col rounded-[28px] bg-white shadow-forte md:inset-x-auto md:top-3 md:bottom-28 md:left-3 md:max-h-none md:w-[420px]">
      <div
        className="flex shrink-0 touch-none items-center justify-between px-4 pt-2 pb-1 md:touch-auto"
        onPointerDown={(e) => { geste.current = { y0: e.clientY, dy: 0, actif: false, points: [{ y: e.clientY, t: e.timeStamp }] }; }}
        onPointerMove={bouge}
        onPointerUp={lache}
        onPointerCancel={() => { geste.current = null; poser(0, "translate 300ms cubic-bezier(0.22, 1, 0.36, 1)"); }}
      >
        <span aria-hidden className="absolute top-2 left-1/2 h-1.5 w-10 -translate-x-1/2 rounded-full bg-bordure md:hidden" />
        <span />
        <button className="appui mt-2 flex h-11 w-11 items-center justify-center rounded-full bg-fond-2" onClick={onFermer} aria-label="Fermer le volet"><X aria-hidden size={20} /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{children}</div>
    </section>
  );
}
