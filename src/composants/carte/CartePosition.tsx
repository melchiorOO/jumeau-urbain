"use client";
// Petite carte avec un repère déplaçable (habitant) : on peut corriger la position au doigt.
import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { chargerMaplibre, styleDeFond, ATTRIBUTION } from "./maplibre";
import { peindreTheme, themeActif } from "./themes";

export function CartePosition({ position, onChange, hauteur = 220 }: { position: [number, number]; onChange: (p: [number, number]) => void; hauteur?: number }) {
  const conteneur = useRef<HTMLDivElement>(null);
  const carte = useRef<import("maplibre-gl").Map | null>(null);
  const repere = useRef<import("maplibre-gl").Marker | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const rappel = useRef(onChange);
  useEffect(() => {
    rappel.current = onChange;
  });

  useEffect(() => {
    let annule = false;
    (async () => {
      try {
        const [m, fond] = await Promise.all([chargerMaplibre(), styleDeFond()]);
        if (annule || !conteneur.current) return;
        const c = new m.Map({ container: conteneur.current, style: fond.style, center: position, zoom: 16.5, attributionControl: false });
        c.on("load", () => peindreTheme(c, themeActif()));
        c.addControl(new m.AttributionControl({ compact: true, customAttribution: ATTRIBUTION }));
        c.addControl(new m.NavigationControl({ showCompass: false }), "top-right");
        const r = new m.Marker({ draggable: true, color: "#FF7A59" }).setLngLat(position).addTo(c);
        r.on("dragend", () => {
          const p = r.getLngLat();
          rappel.current([p.lng, p.lat]);
        });
        c.on("click", (e) => {
          r.setLngLat(e.lngLat);
          rappel.current([e.lngLat.lng, e.lngLat.lat]);
        });
        carte.current = c;
        repere.current = r;
      } catch {
        setErreur("La carte n'a pas pu s'afficher. La position détectée sera utilisée.");
      }
    })();
    return () => {
      annule = true;
      carte.current?.remove();
      carte.current = null;
    };
    // La carte est créée une seule fois ; les changements de position passent par l'effet suivant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const r = repere.current;
    if (!r) return;
    const p = r.getLngLat();
    if (Math.abs(p.lng - position[0]) > 1e-7 || Math.abs(p.lat - position[1]) > 1e-7) {
      r.setLngLat(position);
      carte.current?.easeTo({ center: position });
    }
  }, [position]);

  if (erreur) return <p className="rounded-[12px] bg-fond-2 p-3 text-texte-2">{erreur}</p>;
  return <div ref={conteneur} style={{ height: hauteur }} className="w-full overflow-hidden rounded-[12px] border border-bordure" aria-label="Carte : touchez pour placer le repère" role="application" />;
}
