"use client";
// La carte du jumeau : rues colorées par santé, incidents, chaleur pondérée par la gravité, pics 3D,
// équipements, zones sensibles, historique, tournée. Partagée par la mairie et l'agent.
import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as CarteML, MapLayerMouseEvent } from "maplibre-gl";
import { chargerMaplibre, styleDeFond, ATTRIBUTION, elargir, voileHorsCommune } from "./maplibre";
import { peindreTheme, themeActif } from "./themes";
import { ajouterEpingles, idEpingle, niveauDeGravite } from "./epingles";
import { poidsDanger } from "@/domaine/hexagones";
import { classeSante, type SanteTroncon } from "@/domaine/jumeau";
import { ETAT } from "@/client/couleurs";
import type { IncidentVueAgent } from "@/client/useJumeau";
import type { Position } from "@/domaine/geo";

export interface Couches {
  sante: boolean;
  incidents: boolean;
  chaleur: boolean;
  pics: boolean;
  equipements: boolean;
  zones: boolean;
  passages: boolean;
  historique: boolean;
}
export const couchesParDefaut: Couches = { sante: true, incidents: true, chaleur: true, pics: false, equipements: false, zones: false, passages: false, historique: false };

export interface PropsCarte {
  incidents: IncidentVueAgent[]; // déjà filtrés par l'appelant
  sante: Record<string, SanteTroncon>;
  couches: Couches;
  selection?: string | null;
  nouveaux?: string[];
  trace?: Position[] | null;
  arretsTournee?: { position: Position; ordre: number }[];
  position?: Position | null; // position de l'agent
  centre?: Position;
  vue3D?: boolean;
  onIncident?: (id: string) => void;
  onTroncon?: (id: string) => void;
  hauteur?: string;
  /** Positions à cadrer (aperçu d'une tournée). */
  cadrer?: Position[] | null;
}

type Fc = GeoJSON.FeatureCollection;
const fc = (features: GeoJSON.Feature[]): Fc => ({ type: "FeatureCollection", features });

/** Cercle approximatif de rayon r mètres (zones sensibles). */
function cercle(c: Position, r: number): Position[] {
  const pts: Position[] = [];
  for (let k = 0; k <= 32; k++) {
    const a = (2 * Math.PI * k) / 32;
    pts.push([c[0] + (r * Math.cos(a)) / (111_320 * Math.cos((c[1] * Math.PI) / 180)), c[1] + (r * Math.sin(a)) / 111_320]);
  }
  return pts;
}

export function CarteJumeau(p: PropsCarte) {
  const conteneur = useRef<HTMLDivElement>(null);
  const carte = useRef<CarteML | null>(null);
  const [prete, setPrete] = useState(false);
  const [fondSimple, setFondSimple] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const rappels = useRef({ onIncident: p.onIncident, onTroncon: p.onTroncon });
  useEffect(() => {
    rappels.current = { onIncident: p.onIncident, onTroncon: p.onTroncon };
  });
  const marqueurs = useRef<import("maplibre-gl").Marker[]>([]);
  const marqueurAgent = useRef<import("maplibre-gl").Marker | null>(null);

  // 1. Création de la carte et des couches fixes (fichier ville).
  useEffect(() => {
    let annule = false;
    (async () => {
      try {
        const [m, fond, troncons, equipements, arrets, infos, contour] = await Promise.all([
          chargerMaplibre(),
          styleDeFond(),
          fetch("/api/ville/troncons").then((r) => r.json() as Promise<Fc>),
          fetch("/api/ville/equipements").then((r) => r.json() as Promise<Fc>),
          fetch("/api/ville/arrets").then((r) => r.json() as Promise<Fc>),
          fetch("/api/ville/infos").then((r) => r.json() as Promise<{ data: { emprise: [number, number, number, number] } }>).then((j) => j.data).catch(() => null),
          fetch("/api/ville/contour").then((r) => (r.ok ? (r.json() as Promise<Fc>) : null)).catch(() => null),
        ]);
        if (annule || !conteneur.current) return;
        setFondSimple(fond.simple);
        const c = new m.Map({
          container: conteneur.current,
          style: fond.style,
          center: p.centre ?? [5.4474, 43.5297],
          zoom: 14.6,
          pitch: p.vue3D ? 50 : 0,
          bearing: p.vue3D ? -12 : 0,
          attributionControl: false,
          maxPitch: 70,
          // Seulement la commune et une dizaine de kilomètres autour, pas toute la France.
          ...(infos?.emprise ? { maxBounds: elargir(infos.emprise, 12) as [number, number, number, number], minZoom: 10 } : {}),
        });
        c.addControl(new m.AttributionControl({ compact: true, customAttribution: ATTRIBUTION }));
        // Mention des sources repliée au départ (bouton « i ») : elle cachait le bas de la carte sur téléphone.
        c.once("load", () => conteneur.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"));
        c.addControl(new m.NavigationControl({ visualizePitch: true }), "top-right");
        c.addControl(new m.ScaleControl({ unit: "metric" }), "bottom-left");
        c.on("load", async () => {
          if (annule) return;
          // Palette de la carte (themes.ts) ; les bâtiments 3D éventuels restent discrets.
          const theme = themeActif();
          peindreTheme(c, theme);
          for (const l of c.getStyle().layers ?? []) if (l.type === "fill-extrusion") c.setPaintProperty(l.id, "fill-extrusion-opacity", 0.35);
          if (infos?.emprise) {
            // Au-delà de la commune, la carte passe au second plan par anneaux, sans coupure nette.
            c.addSource("voile", { type: "geojson", data: voileHorsCommune(infos.emprise) });
            c.addLayer({ id: "voile", type: "fill", source: "voile", paint: { "fill-color": theme.fond, "fill-opacity": ["case", ["==", ["get", "km"], 10], 0.82, 0.09], "fill-antialias": false } });
          }
          if (contour) {
            c.addSource("contour", { type: "geojson", data: contour });
            c.addLayer({ id: "contour", type: "line", source: "contour", paint: { "line-color": theme.encre, "line-opacity": 0.35, "line-width": 1.5, "line-dasharray": [3, 2] } });
          }

          c.addSource("troncons", { type: "geojson", data: troncons, promoteId: "id" });
          c.addLayer({
            id: "troncons-sante",
            type: "line",
            source: "troncons",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: {
              "line-color": ["match", ["coalesce", ["feature-state", "classe"], "non_observe"], "bon", ETAT.correct, "moyen", ETAT.attention, "mauvais", ETAT.danger, ETAT.nonObserve],
              "line-width": ["interpolate", ["linear"], ["zoom"], 12, ["case", ["==", ["coalesce", ["feature-state", "classe"], "non_observe"], "non_observe"], 0.6, 2.5], 17, ["case", ["==", ["coalesce", ["feature-state", "classe"], "non_observe"], "non_observe"], 2, 7]],
              // Les rues en bon état restent discrètes : l'œil va aux rues à surveiller.
              "line-opacity": ["match", ["coalesce", ["feature-state", "classe"], "non_observe"], "non_observe", 0, "bon", 0.12, 0.85],
            },
          });
          // Zone de clic plus large que le trait.
          c.addLayer({ id: "troncons-clic", type: "line", source: "troncons", paint: { "line-width": 14, "line-opacity": 0 } });

          const sensibles = [...equipements.features, ...arrets.features].filter((f) => (f.properties as { sensible?: boolean })?.sensible && (f.properties as { type: string }).type !== "arret_bus");
          c.addSource("zones", { type: "geojson", data: fc(sensibles.map((f) => ({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [cercle((f.geometry as GeoJSON.Point).coordinates as Position, 50)] } }))) });
          c.addLayer({ id: "zones", type: "fill", source: "zones", paint: { "fill-color": ETAT.marine, "fill-opacity": 0.1, "fill-outline-color": ETAT.marine } });

          c.addSource("equipements", { type: "geojson", data: fc([...equipements.features.filter((f) => (f.properties as { type: string }).type !== "lampadaire"), ...arrets.features]) });
          c.addLayer({
            id: "equipements",
            type: "circle",
            source: "equipements",
            paint: { "circle-radius": ["match", ["get", "type"], "arret_bus", 3, 5], "circle-color": "#ffffff", "circle-stroke-color": ETAT.marine, "circle-stroke-width": 2 },
          });

          c.addSource("incidents", { type: "geojson", data: fc([]), promoteId: "id" });
          c.addLayer({
            id: "chaleur",
            type: "heatmap",
            source: "incidents",
            filter: ["==", ["get", "ouvert"], true],
            paint: {
              "heatmap-weight": ["get", "poids"],
              // Une gaussienne par incident, pondérée par le danger : des pics lisses et arrondis.
              "heatmap-radius": ["interpolate", ["exponential", 1.6], ["zoom"], 11, 22, 14, 48, 17, 110],
              "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 11, 1.4, 14, 1.9, 17, 2.4],
              "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(52,199,89,0)", 0.12, "rgba(52,199,89,0.35)", 0.3, "rgba(160,220,60,0.55)", 0.5, "rgba(255,214,10,0.7)", 0.7, "rgba(255,159,10,0.8)", 0.88, "rgba(255,69,58,0.85)", 1, "rgba(215,0,21,0.9)"],
              "heatmap-opacity": ["interpolate", ["linear"], ["zoom"], 11, 0.9, 17, 0.7],
            },
          });
          c.addLayer({
            id: "historique",
            type: "circle",
            source: "incidents",
            filter: ["==", ["get", "statut"], "resolu"],
            paint: { "circle-radius": 4, "circle-color": "#ffffff", "circle-stroke-color": ETAT.correct, "circle-stroke-width": 2, "circle-opacity": 0.9 },
          });
          c.addLayer({
            id: "passages",
            type: "circle",
            source: "incidents",
            filter: [">", ["get", "nbPassages"], 0],
            paint: { "circle-radius": 13, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": ETAT.marine, "circle-stroke-width": 2, "circle-stroke-opacity": 0.7 },
          });
          // Halo sous l'épingle : sélection (anneau noir) et « à vérifier » (anneau orange).
          c.addLayer({
            id: "incidents-halo",
            type: "circle",
            source: "incidents",
            filter: ["==", ["get", "ouvert"], true],
            paint: {
              "circle-radius": ["interpolate", ["linear"], ["zoom"],
                12, ["case", ["boolean", ["feature-state", "choisi"], false], 20, 0],
                13.5, ["case", ["boolean", ["feature-state", "choisi"], false], 22, ["==", ["get", "aVerifier"], true], 13, 0],
                16, ["case", ["boolean", ["feature-state", "choisi"], false], 26, ["==", ["get", "aVerifier"], true], 17, 0]],
              "circle-color": "rgba(0,0,0,0)",
              "circle-stroke-color": ["case", ["boolean", ["feature-state", "choisi"], false], theme.encre, ETAT.attention],
              "circle-stroke-width": ["case", ["boolean", ["feature-state", "choisi"], false], 3.5, 1.8],
              "circle-stroke-opacity": ["case", ["boolean", ["feature-state", "choisi"], false], 1, 0.75],
              "circle-translate": [0, -1],
            },
          });
          await ajouterEpingles(c);
          c.addLayer({
            id: "incidents",
            type: "symbol",
            source: "incidents",
            filter: ["==", ["get", "ouvert"], true],
            layout: {
              "icon-image": ["get", "epingle"],
              "icon-size": ["interpolate", ["linear"], ["zoom"], 11, ["+", 0.5, ["*", 0.05, ["get", "gravite"]]], 15, ["+", 0.78, ["*", 0.06, ["get", "gravite"]]], 17, ["+", 0.95, ["*", 0.07, ["get", "gravite"]]]],
              "icon-allow-overlap": true,
              "symbol-sort-key": ["get", "gravite"],
              // Gravité écrite sous l'épingle, de près : jamais la couleur seule.
              "text-field": ["step", ["zoom"], "", 15, ["concat", "gravité ", ["to-string", ["get", "gravite"]]]],
              "text-font": ["Noto Sans Bold"],
              "text-size": 11,
              "text-offset": [0, 1.9],
              "text-optional": true,
            },
            paint: {
              "icon-opacity": ["case", ["==", ["get", "aReverifier"], true], 0.6, 1],
              "text-color": "#3a3a40",
              "text-halo-color": "#ffffff",
              "text-halo-width": 1.5,
            },
          });

          c.addSource("tournee", { type: "geojson", data: fc([]) });
          // Tracé de la tournée façon itinéraire : bleu plein avec un liseré blanc.
          c.addLayer({ id: "tournee-liseré", type: "line", source: "tournee", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#ffffff", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 6, 17, 13] } }, "incidents-halo");
          c.addLayer({ id: "tournee", type: "line", source: "tournee", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ETAT.route, "line-width": ["interpolate", ["linear"], ["zoom"], 12, 3.5, 17, 8] } }, "incidents-halo");

          c.on("click", "incidents", (e: MapLayerMouseEvent) => {
            const id = e.features?.[0]?.properties?.id;
            if (id) rappels.current.onIncident?.(String(id));
          });
          c.on("click", "troncons-clic", (e: MapLayerMouseEvent) => {
            if (c.queryRenderedFeatures(e.point, { layers: ["incidents"] }).length) return;
            const id = e.features?.[0]?.properties?.id;
            if (id) rappels.current.onTroncon?.(String(id));
          });
          for (const l of ["incidents", "troncons-clic"]) {
            c.on("mouseenter", l, () => (c.getCanvas().style.cursor = "pointer"));
            c.on("mouseleave", l, () => (c.getCanvas().style.cursor = ""));
          }
          carte.current = c;
          setPrete(true);
        });
      } catch {
        setErreur("La carte n'a pas pu se charger. Vérifiez la connexion puis rechargez la page.");
      }
    })();
    return () => {
      annule = true;
      carte.current?.remove();
      carte.current = null;
    };
    // Création unique ; les données passent par les effets suivants.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Incidents et pics.
  useEffect(() => {
    const c = carte.current;
    if (!prete || !c) return;
    const features: GeoJSON.Feature[] = p.incidents.map((i) => {
      const ouvert = i.statut !== "resolu" && i.statut !== "rejete";
      const proche = i.lieuSensibleDistanceM !== null && i.lieuSensibleDistanceM < 100;
      return {
        type: "Feature",
        id: i.id,
        geometry: { type: "Point", coordinates: i.position },
        properties: {
          id: i.id,
          gravite: i.gravite,
          statut: i.statut,
          ouvert,
          couleur: i.gravite >= 4 ? ETAT.danger : i.gravite === 3 ? ETAT.attention : ETAT.correct,
          epingle: idEpingle(i.categorie, niveauDeGravite(i.gravite)),
          poids: poidsDanger(i.gravite, proche),
          aVerifier: i.statut === "a_verifier" || i.statut === "peut_etre_repare",
          aReverifier: i.aReverifier,
          nbPassages: i.nbPassages,
        },
      };
    });
    (c.getSource("incidents") as GeoJSONSource).setData(fc(features));
  }, [prete, p.incidents]);

  // 3. Santé des tronçons (état de chaque élément, pas une couche de plus).
  const santePrecedente = useRef<Set<string>>(new Set());
  useEffect(() => {
    const c = carte.current;
    if (!prete || !c) return;
    for (const id of santePrecedente.current) if (!(id in p.sante)) c.removeFeatureState({ source: "troncons", id }, "classe");
    for (const [id, s] of Object.entries(p.sante)) c.setFeatureState({ source: "troncons", id }, { classe: classeSante(s.sante) });
    santePrecedente.current = new Set(Object.keys(p.sante));
  }, [prete, p.sante]);

  // 4. Couches visibles.
  useEffect(() => {
    const c = carte.current;
    if (!prete || !c) return;
    const vis = (id: string, v: boolean) => c.getLayer(id) && c.setLayoutProperty(id, "visibility", v ? "visible" : "none");
    vis("troncons-sante", p.couches.sante);
    vis("incidents", p.couches.incidents);
    vis("incidents-halo", p.couches.incidents);
    vis("chaleur", p.couches.chaleur);
    vis("equipements", p.couches.equipements);
    vis("zones", p.couches.zones);
    vis("passages", p.couches.passages);
    vis("historique", p.couches.historique);
  }, [prete, p.couches, p.vue3D]);

  // 5. Sélection.
  const choisiAvant = useRef<string | null>(null);
  useEffect(() => {
    const c = carte.current;
    if (!prete || !c) return;
    if (choisiAvant.current) c.setFeatureState({ source: "incidents", id: choisiAvant.current }, { choisi: false });
    if (p.selection) c.setFeatureState({ source: "incidents", id: p.selection }, { choisi: true });
    choisiAvant.current = p.selection ?? null;
  }, [prete, p.selection, p.incidents]);

  // 6. Nouveaux signalements : courte animation à leur position.
  useEffect(() => {
    const c = carte.current;
    if (!prete || !c || !p.nouveaux?.length) return;
    chargerMaplibre().then((m) => {
      for (const id of p.nouveaux!) {
        const i = p.incidents.find((x) => x.id === id);
        if (!i) continue;
        const el = document.createElement("div");
        el.className = "apparait";
        el.style.cssText = `width:52px;height:52px;border-radius:50%;border:4px solid ${ETAT.accent};background:rgba(255,122,89,.18)`;
        el.setAttribute("aria-hidden", "true");
        const mk = new m.Marker({ element: el }).setLngLat(i.position).addTo(c);
        marqueurs.current.push(mk);
        setTimeout(() => mk.remove(), 4000);
      }
    });
  }, [prete, p.nouveaux, p.incidents]);

  // 7. Tournée : tracé et numéros d'arrêts.
  const marqueursArrets = useRef<import("maplibre-gl").Marker[]>([]);
  useEffect(() => {
    const c = carte.current;
    if (!prete || !c) return;
    (c.getSource("tournee") as GeoJSONSource).setData(fc(p.trace && p.trace.length > 1 ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: p.trace } }] : []));
    marqueursArrets.current.forEach((mk) => mk.remove());
    marqueursArrets.current = [];
    if (!p.arretsTournee?.length) return;
    chargerMaplibre().then((m) => {
      for (const a of p.arretsTournee!) {
        const el = document.createElement("div");
        el.textContent = String(a.ordre);
        el.style.cssText = `min-width:26px;height:26px;padding:0 7px;border-radius:13px;background:${ETAT.marine};color:#fff;font:700 13px/26px 'Plus Jakarta Sans',sans-serif;text-align:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(28,28,36,.3)`;
        el.setAttribute("aria-label", `Arrêt ${a.ordre}`);
        marqueursArrets.current.push(new m.Marker({ element: el, offset: [17, -19] }).setLngLat(a.position).addTo(c));
      }
    });
  }, [prete, p.trace, p.arretsTournee]);

  // 8. Position de l'agent.
  useEffect(() => {
    const c = carte.current;
    if (!prete || !c) return;
    if (!p.position) {
      marqueurAgent.current?.remove();
      marqueurAgent.current = null;
      return;
    }
    chargerMaplibre().then((m) => {
      if (!marqueurAgent.current) {
        const el = document.createElement("div");
        el.style.cssText = `width:22px;height:22px;border-radius:50%;background:${ETAT.route};border:4px solid #fff;box-shadow:0 0 0 10px rgba(10,132,255,.18),0 2px 6px rgba(28,28,36,.3)`;
        el.setAttribute("aria-label", "Ma position");
        marqueurAgent.current = new m.Marker({ element: el }).setLngLat(p.position!).addTo(c);
      } else marqueurAgent.current.setLngLat(p.position!);
    });
  }, [prete, p.position]);

  // 9. Recentrage demandé.
  useEffect(() => {
    if (prete && p.centre) carte.current?.easeTo({ center: p.centre, duration: 600 });
  }, [prete, p.centre]);

  // 9 bis. Cadrage sur un ensemble de points (tournée).
  useEffect(() => {
    const c = carte.current;
    if (!prete || !c || !p.cadrer || p.cadrer.length === 0) return;
    const lons = p.cadrer.map((x) => x[0]), lats = p.cadrer.map((x) => x[1]);
    c.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], { padding: 90, maxZoom: 16, duration: 800 });
  }, [prete, p.cadrer]);

  // 10. Bascule 2D / 3D.
  useEffect(() => {
    if (prete) carte.current?.easeTo({ pitch: p.vue3D ? 50 : 0, bearing: p.vue3D ? -12 : 0, duration: 600 });
  }, [prete, p.vue3D]);

  if (erreur) return <div className="flex h-full items-center justify-center bg-fond-2 p-6 text-center text-texte-2">{erreur}</div>;
  return (
    <div className="relative h-full w-full" style={{ height: p.hauteur }}>
      <div ref={conteneur} className="h-full w-full" role="application" aria-label="Carte du jumeau numérique" />
      {!prete && <div className="absolute inset-0 flex items-center justify-center bg-fond-2/80 text-texte-2">Chargement de la carte…</div>}
      {fondSimple && <p className="absolute bottom-8 left-2 rounded bg-white/90 px-2 py-1 text-xs text-texte-2">Fond de carte indisponible : fond simple tiré du fichier ville.</p>}
    </div>
  );
}
