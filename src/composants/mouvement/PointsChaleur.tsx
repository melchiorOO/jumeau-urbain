"use client";
// Champ de points gris qui se change en carte de chaleur là où passe le doigt (idée : Bencho heat-word).
// Sans doigt, un point chaud se promène seul : c'est l'écran d'attente pendant l'analyse de la photo.
import { useEffect, useRef } from "react";

const PAS = 14;
const RAYON_CHALEUR = 70;

function couleur(t: number): string {
  // Du gris au jaune, puis à l'orange et au rouge, comme la carte de chaleur.
  const arrets: [number, [number, number, number]][] = [[0, [210, 212, 220]], [0.35, [255, 214, 10]], [0.7, [255, 122, 89]], [1, [255, 69, 58]]];
  for (let i = 1; i < arrets.length; i++) {
    const [t1, c1] = arrets[i];
    const [t0, c0] = arrets[i - 1];
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0);
      return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * k)).join(",")})`;
    }
  }
  return "rgb(255,69,58)";
}

export function PointsChaleur({ className }: { className?: string }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const doigt = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const c = toile.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ratio = window.devicePixelRatio || 1;
    let raf = 0;
    const debut = performance.now();
    const dessiner = (t: number) => {
      const { width: l, height: h } = c.getBoundingClientRect();
      if (c.width !== Math.round(l * ratio)) { c.width = Math.round(l * ratio); c.height = Math.round(h * ratio); }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, l, h);
      const s = (t - debut) / 1000;
      // Deux points chauds qui se promènent en boucles douces, ou le doigt s'il est posé.
      const chauds = doigt.current
        ? [doigt.current]
        : [
            { x: l * (0.5 + 0.32 * Math.sin(s * 0.9)), y: h * (0.5 + 0.28 * Math.sin(s * 1.3 + 1)) },
            { x: l * (0.5 + 0.3 * Math.cos(s * 0.7 + 2)), y: h * (0.5 + 0.3 * Math.sin(s * 0.8)) },
          ];
      for (let x = PAS / 2; x < l; x += PAS) {
        for (let y = PAS / 2; y < h; y += PAS) {
          let chaleur = 0;
          for (const p of chauds) chaleur += Math.max(0, 1 - Math.hypot(x - p.x, y - p.y) / RAYON_CHALEUR);
          chaleur = Math.min(1, chaleur);
          ctx.beginPath();
          ctx.fillStyle = couleur(chaleur);
          ctx.globalAlpha = 0.55 + chaleur * 0.45;
          ctx.arc(x, y, 1.6 + chaleur * 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (!calme) raf = requestAnimationFrame(dessiner);
    };
    raf = requestAnimationFrame(dessiner);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={toile}
      aria-hidden
      className={className}
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); doigt.current = { x: e.clientX - r.left, y: e.clientY - r.top }; }}
      onPointerLeave={() => { doigt.current = null; }}
    />
  );
}
