"use client";
// Avancement du véhicule sur l'itinéraire : trajet simulé (démo) ou position GPS réelle.
import { useCallback, useEffect, useRef, useState } from "react";
import { capA, pointA, projeter, type Itineraire } from "@/domaine/navigation";
import type { Position } from "@/domaine/geo";

/** Vitesse affichée en simulation, et accélération pour que la démo ne dure pas une heure. */
export const VITESSE_SIMULEE_KMH = 30;
export const ACCELERATION_SIMULATION = 3;
const PAS_MS = 100;
const RALENTI_M = 120; // le véhicule ralentit en approchant d'un arrêt

export interface EtatConduite {
  s: number;
  position: Position;
  cap: number;
  vitesseKmh: number;
  ecartM: number;
  enPause: boolean;
  source: "simulation" | "gps";
  erreurGps: string | null;
}

/**
 * `objectif` : distance de l'arrêt suivant sur l'itinéraire. La simulation s'y arrête toute seule,
 * comme le véhicule qui se gare ; `reprendre()` repart vers l'arrêt d'après.
 */
export function useConduite(it: Itineraire, objectif: number | null, source: "simulation" | "gps") {
  const [etat, setEtat] = useState<EtatConduite>(() => ({ s: 0, position: pointA(it, 0), cap: capA(it, 0), vitesseKmh: 0, ecartM: 0, enPause: false, source, erreurGps: null }));
  const sRef = useRef(0);
  const pauseRef = useRef(false);
  const objectifRef = useRef(objectif);
  useEffect(() => {
    objectifRef.current = objectif;
  }, [objectif]);

  // Simulation : avance à vitesse constante, ralentit puis s'arrête à chaque arrêt.
  useEffect(() => {
    if (source !== "simulation") return;
    const minuteur = setInterval(() => {
      if (pauseRef.current) return;
      const cible = objectifRef.current ?? it.longueur;
      const reste = cible - sRef.current;
      if (reste <= 0.5) {
        pauseRef.current = true;
        setEtat((e) => ({ ...e, vitesseKmh: 0, enPause: true }));
        return;
      }
      const facteur = Math.max(0.25, Math.min(1, reste / RALENTI_M));
      const vitesseMs = (VITESSE_SIMULEE_KMH / 3.6) * facteur;
      const s = Math.min(cible, sRef.current + vitesseMs * ACCELERATION_SIMULATION * (PAS_MS / 1000));
      sRef.current = s;
      setEtat((e) => ({ ...e, s, position: pointA(it, s), cap: capA(it, s), vitesseKmh: Math.round(VITESSE_SIMULEE_KMH * facteur), ecartM: 0, enPause: false }));
    }, PAS_MS);
    return () => clearInterval(minuteur);
  }, [it, source]);

  // GPS : la position réelle est ramenée sur l'itinéraire, sans revenir en arrière.
  useEffect(() => {
    if (source !== "gps") return;
    if (!("geolocation" in navigator)) {
      const t = setTimeout(() => setEtat((e) => ({ ...e, erreurGps: "Ce téléphone ne donne pas sa position." })), 0);
      return () => clearTimeout(t);
    }
    const id = navigator.geolocation.watchPosition(
      (g) => {
        const p: Position = [g.coords.longitude, g.coords.latitude];
        const { s, ecartM } = projeter(it, p, Math.max(0, sRef.current - 30));
        sRef.current = s;
        const v = g.coords.speed !== null && g.coords.speed >= 0 ? g.coords.speed * 3.6 : 0;
        setEtat((e) => ({ ...e, s, position: p, cap: g.coords.heading ?? capA(it, s), vitesseKmh: Math.round(v), ecartM, erreurGps: null }));
      },
      (err) => setEtat((e) => ({ ...e, erreurGps: err.code === 1 ? "Position refusée : autorisez-la dans le navigateur." : "Position introuvable pour l'instant." })),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [it, source]);

  const pause = useCallback(() => {
    pauseRef.current = true;
    setEtat((e) => ({ ...e, enPause: true, vitesseKmh: 0 }));
  }, []);
  /** Repart ; donner le prochain objectif évite de se réarrêter aussitôt sur l'arrêt qu'on quitte. */
  const reprendre = useCallback((prochainObjectif?: number | null) => {
    if (prochainObjectif !== undefined) objectifRef.current = prochainObjectif;
    pauseRef.current = false;
    setEtat((e) => ({ ...e, enPause: false }));
  }, []);

  return { etat, pause, reprendre };
}
