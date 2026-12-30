"use client";
// Carte de conduite : inclinée, tournée dans le sens de la marche, qui suit le véhicule.
// L'itinéraire déjà parcouru passe en gris, le reste en bleu ; arrêts numérotés et incidents sur la route.
import { useEffect, useRef, useState } from "react";
import { chargerMaplibre, styleDeFond, ATTRIBUTION, type CarteMapLibre } from "@/composants/carte/maplibre";
import { themeActif } from "@/composants/carte/themes";
import { chargerCommune, habillerFond } from "@/composants/carte/commune";
import { ajouterEpingles, idEpingle, niveauDeGravite } from "@/composants/carte/epingles";
import { pointA, type Itineraire } from "@/domaine/navigation";
import type { Position } from "@/domaine/geo";
import { ETAT } from "@/client/couleurs";

export interface PointCarte { id: string; position: Position; categorie: string; gravite: number }

const ZOOM_CONDUITE = 17.2;
const INCLINAISON = 62;

/** Partie de l'itinéraire avant (faite) ou après (restante) la distance s. */
function morceau(it: Itineraire, s: number, apres: boolean): Position[] {
  const ici = pointA(it, s);
  const points = it.trace.filter((_, i) => (apres ? it.abscisses[i] > s : it.abscisses[i] < s));
  return apres ? [ici, ...points] : [...points, ici];
}
const ligne = (coords: Position[]) => ({ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: coords.length > 1 ? coords : [coords[0], coords[0]] } });

function elementVehicule() {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<svg width="54" height="54" viewBox="0 0 54 54"><defs><filter id="o" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#3b2c7d" flood-opacity=".35"/></filter></defs><circle cx="27" cy="27" r="22" fill="#fff" filter="url(#o)"/><path d="M27 10 L40 40 L27 33 L14 40 Z" fill="${ETAT.route}" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>`;
  return el;
}

function elementArret(ordre: number, fait: boolean) {
  const el = document.createElement("div");
  el.className = "pointer-events-none";
  el.innerHTML = `<span style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:999px;background:${fait ? "#8c8798" : "#3b2c7d"};color:#fff;font:700 14px/1 var(--font-sans),sans-serif;border:3px solid #fff;box-shadow:0 2px 6px rgb(59 44 125/.3)">${ordre}</span>`;
  return el;
}

export function CarteConduite({ it, s, cap, position, arrets, arretsFaits, incidents, suivre }: { it: Itineraire; s: number; cap: number; position: Position; arrets: Position[]; arretsFaits: number; incidents: PointCarte[]; suivre: boolean }) {
  const conteneur = useRef<HTMLDivElement>(null);
  const carte = useRef<CarteMapLibre | null>(null);
  const vehicule = useRef<import("maplibre-gl").Marker | null>(null);
  const marqueurs = useRef<import("maplibre-gl").Marker[]>([]);
  const [prete, setPrete] = useState(false);
  const depart = useRef({ position, cap, it });

  useEffect(() => {
    let annule = false;
    (async () => {
      const [m, fond, commune] = await Promise.all([chargerMaplibre(), styleDeFond(), chargerCommune()]);
      if (annule || !conteneur.current) return;
      const theme = themeActif();
      const c = new m.Map({ container: conteneur.current, style: habillerFond(fond.style, theme, commune), center: depart.current.position, zoom: ZOOM_CONDUITE, pitch: INCLINAISON, bearing: depart.current.cap, maxPitch: 70, attributionControl: false, interactive: true });
      c.addControl(new m.AttributionControl({ compact: true, customAttribution: ATTRIBUTION }));
      c.once("load", () => c.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"));
      c.once("load", () => conteneur.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"));
      c.on("style.load", async () => {
        if (annule) return;
        if (c.getLayer("building-3d")) c.setPaintProperty("building-3d", "fill-extrusion-opacity", 0.6);
        // Bâtiments en volume, discrets : on voit la rue comme depuis le pare-brise.
        const sources = c.getStyle().sources ?? {};
        const tuiles = Object.keys(sources).find((k) => sources[k].type === "vector");
        if (tuiles && !c.getStyle().layers?.some((l) => l.type === "fill-extrusion")) {
          c.addLayer({ id: "volumes", type: "fill-extrusion", source: tuiles, "source-layer": "building", minzoom: 15, paint: { "fill-extrusion-color": theme.batiment3d, "fill-extrusion-height": ["coalesce", ["get", "render_height"], 8], "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0], "fill-extrusion-opacity": 0.55 } });
        }
        await ajouterEpingles(c);
        c.addSource("faite", { type: "geojson", data: ligne([depart.current.it.trace[0]]) });
        c.addSource("restante", { type: "geojson", data: ligne(depart.current.it.trace) });
        c.addLayer({ id: "faite", type: "line", source: "faite", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": theme.sombre ? "#4b4468" : "#bdb5cf", "line-width": ["interpolate", ["linear"], ["zoom"], 14, 6, 18, 16] } });
        c.addLayer({ id: "restante-lisere", type: "line", source: "restante", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": theme.sombre ? "#0f0b20" : "#ffffff", "line-width": ["interpolate", ["linear"], ["zoom"], 14, 9, 18, 24] } });
        c.addLayer({ id: "restante", type: "line", source: "restante", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": theme.sombre ? ETAT.accent : ETAT.route, "line-width": ["interpolate", ["linear"], ["zoom"], 14, 6, 18, 16] } });
        c.addSource("incidents", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        c.addLayer({ id: "incidents", type: "symbol", source: "incidents", layout: { "icon-image": ["get", "epingle"], "icon-size": 0.85, "icon-allow-overlap": true, "icon-pitch-alignment": "viewport" } });
        vehicule.current = new m.Marker({ element: elementVehicule(), rotationAlignment: "map", pitchAlignment: "map" }).setLngLat(depart.current.position).setRotation(depart.current.cap).addTo(c);
        setPrete(true);
      });
      carte.current = c;
    })();
    return () => {
      annule = true;
      carte.current?.remove();
      carte.current = null;
    };
    // La carte n'est créée qu'une fois ; un nouvel itinéraire change seulement les lignes, plus bas.
  }, []);

  // Incidents de la route.
  useEffect(() => {
    const c = carte.current;
    if (!prete || !c) return;
    (c.getSource("incidents") as import("maplibre-gl").GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: incidents.map((i) => ({ type: "Feature", properties: { epingle: idEpingle(i.categorie, niveauDeGravite(i.gravite)) }, geometry: { type: "Point", coordinates: i.position } })),
    });
  }, [prete, incidents]);

  // Arrêts numérotés, grisés une fois faits.
  useEffect(() => {
    const c = carte.current;
    if (!prete || !c) return;
    let annule = false;
    chargerMaplibre().then((m) => {
      if (annule) return;
      marqueurs.current.forEach((x) => x.remove());
      marqueurs.current = arrets.map((p, k) => new m.Marker({ element: elementArret(k + 1, k < arretsFaits), offset: [0, -18] }).setLngLat(p).addTo(c));
    });
    return () => {
      annule = true;
    };
  }, [prete, arrets, arretsFaits]);

  // Le véhicule avance : tracé, flèche et caméra.
  useEffect(() => {
    const c = carte.current;
    if (!prete || !c) return;
    (c.getSource("faite") as import("maplibre-gl").GeoJSONSource | undefined)?.setData(ligne(morceau(it, s, false)));
    (c.getSource("restante") as import("maplibre-gl").GeoJSONSource | undefined)?.setData(ligne(morceau(it, s, true)));
    vehicule.current?.setLngLat(position).setRotation(cap);
    if (suivre) {
      const h = c.getContainer().clientHeight;
      // Le véhicule est placé dans le bas de l'écran (au-dessus des questions) : on voit la route devant soi.
      c.easeTo({ center: position, bearing: cap, pitch: INCLINAISON, zoom: ZOOM_CONDUITE, padding: { top: Math.round(h * 0.3), bottom: Math.round(h * 0.14), left: 0, right: 0 }, duration: 160, easing: (t) => t });
    }
  }, [prete, it, s, cap, position, suivre]);

  // MapLibre impose « position: relative » à son conteneur : il vit donc dans un cadre absolu.
  return (
    <div className="absolute inset-0 bg-fond-2">
      <div ref={conteneur} className="h-full w-full" />
    </div>
  );
}
