"use client";
// Noms des rues de l'itinéraire, lus dans le fichier ville (tronçons), pour dire « sur Cours Mirabeau ».
import { distancePointLigneM, type Position } from "@/domaine/geo";

interface FcTroncons { features: { geometry: { coordinates: Position[] }; properties: { nom: string | null } }[] }
const RAYON_M = 25;
let rues: Promise<FcTroncons> | null = null; // lu une seule fois : le fichier est lourd et l'itinéraire peut changer en route

export async function chargerNomsDeRues(trace: Position[]): Promise<(p: Position) => string | null> {
  rues ??= fetch("/api/ville/troncons").then((r) => (r.ok ? (r.json() as Promise<FcTroncons>) : Promise.reject(new Error("rues indisponibles"))));
  rues.catch(() => (rues = null));
  const fc = await rues;
  // Seulement les tronçons nommés proches de l'itinéraire.
  const lons = trace.map((p) => p[0]), lats = trace.map((p) => p[1]);
  const [o, s, e, n] = [Math.min(...lons) - 0.003, Math.min(...lats) - 0.002, Math.max(...lons) + 0.003, Math.max(...lats) + 0.002];
  const proches = fc.features.filter((f) => f.properties.nom && f.geometry.coordinates.some(([x, y]) => x >= o && x <= e && y >= s && y <= n));
  return (p) => {
    let meilleur: { nom: string; d: number } | null = null;
    for (const f of proches) {
      const d = distancePointLigneM(p, f.geometry.coordinates);
      if (d < RAYON_M && (!meilleur || d < meilleur.d)) meilleur = { nom: f.properties.nom!, d };
    }
    return meilleur?.nom ?? null;
  };
}
