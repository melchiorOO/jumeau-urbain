"use client";
// « Masquer une zone » : l'habitant passe le doigt sur une plaque ou un visage oublié ; la zone est pixellisée.
import { useEffect, useRef, useState } from "react";
import { Check, Undo2, X } from "lucide-react";
import { pixelliser, type Zone } from "@/client/floutage";
import { versJpeg } from "@/client/photo";

export function MasquerZone({ photo, onFini, onAnnuler }: { photo: string; onFini: (photo: string, zones: number) => void; onAnnuler: () => void }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const original = useRef<HTMLImageElement | null>(null);
  const [zones, setZones] = useState<Zone[]>([]);
  const debut = useRef<{ x: number; y: number } | null>(null);
  const [encours, setEncours] = useState<Zone | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      original.current = img;
      const c = toile.current!;
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext("2d")!.drawImage(img, 0, 0);
    };
    img.src = `data:image/jpeg;base64,${photo}`;
  }, [photo]);

  // Redessine l'original, puis les zones (pixellisées) et le rectangle en cours.
  useEffect(() => {
    const c = toile.current;
    const img = original.current;
    if (!c || !img) return;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    for (const z of zones) pixelliser(c, z, 0);
    if (encours) {
      ctx.strokeStyle = "#f5b400";
      ctx.lineWidth = Math.max(3, c.width / 200);
      ctx.strokeRect(encours.x, encours.y, encours.l, encours.h);
    }
  }, [zones, encours]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  };
  const rect = (a: { x: number; y: number }, b: { x: number; y: number }): Zone => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), l: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });

  async function appliquer() {
    const c = toile.current!;
    onFini(await versJpeg(c), zones.length);
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/90 p-3 text-white" role="dialog" aria-label="Masquer une zone de la photo">
      <p className="mb-2 text-lg font-semibold">Passez le doigt sur la plaque ou le visage à cacher.</p>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <canvas
          ref={toile}
          className="max-h-full max-w-full touch-none rounded"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); debut.current = point(e); }}
          onPointerMove={(e) => debut.current && setEncours(rect(debut.current, point(e)))}
          onPointerUp={(e) => {
            if (debut.current) {
              const z = rect(debut.current, point(e));
              if (z.l > 8 && z.h > 8) setZones((l) => [...l, z]);
            }
            debut.current = null;
            setEncours(null);
          }}
        />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <button className="bouton-secondaire bg-white" onClick={onAnnuler}><X aria-hidden /> Annuler</button>
        <button className="bouton-secondaire bg-white" onClick={() => setZones((l) => l.slice(0, -1))} disabled={!zones.length}><Undo2 aria-hidden /> Défaire</button>
        <button className="bouton-principal" onClick={appliquer}><Check aria-hidden /> Terminé</button>
      </div>
    </div>
  );
}
