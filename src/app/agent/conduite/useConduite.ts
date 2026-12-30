"use client";
// Avancement du véhicule sur l'itinéraire : trajet simulé (démo) ou position GPS réelle.
import { useCallback, useEffect, useRef, useState } from "react";
import { capA, pointA, projeter, SEUIL_HORS_ITINERAIRE_M, type Itineraire } from "@/domaine/navigation";
import type { Position } from "@/domaine/geo";
import type { PointTrajet } from "@/domaine/vitesses";
import { appeler } from "@/client/api";
import { reglagesRecalcul } from "@/config/reglages";

/** Vitesse affichée en simulation, et accélération pour que la démo ne dure pas une heure. */
export const VITESSE_SIMULEE_KMH = 30;
export const ACCELERATION_SIMULATION = 3;
const PAS_MS = 100;
const PRECISION_MAX_M = 25; // position plus vague que ça : ni recalcul, ni apprentissage
const ENVOI_POINTS = 60;
const PRES_ARRET_M = 60; // autour d'un arrêt on se gare et on travaille : ce n'est pas de la conduite
const RALENTI_M = 120; // le véhicule ralentit en approchant d'un arrêt

export interface EtatConduite {
  s: number;
  position: Position;
  cap: number;
  capMarche: number | null; // sens de marche mesuré par le GPS ; null à l'arrêt ou inconnu
  vitesseKmh: number;
  ecartM: number;
  horsTrace: number; // positions GPS précises de suite loin du tracé
  enPause: boolean;
  source: "simulation" | "gps";
  erreurGps: string | null;
}

/**
 * `objectif` : distance de l'arrêt suivant sur l'itinéraire. La simulation s'y arrête toute seule,
 * comme le véhicule qui se gare ; `reprendre()` repart vers l'arrêt d'après.
 */
export function useConduite(it: Itineraire, objectif: number | null, source: "simulation" | "gps") {
  const [etat, setEtat] = useState<EtatConduite>(() => ({ s: 0, position: pointA(it, 0), cap: capA(it, 0), capMarche: null, vitesseKmh: 0, ecartM: 0, horsTrace: 0, enPause: false, source, erreurGps: null }));
  const sRef = useRef(0);
  const pauseRef = useRef(false);
  const objectifRef = useRef(objectif);
  const trajet = useRef<PointTrajet[]>([]);
  // Entre deux itinéraires, une position serait mesurée sur l'ancien tracé : on l'ignore.
  const [depart, setDepart] = useState(0);
  const changement = useRef(false);
  useEffect(() => {
    objectifRef.current = objectif;
  }, [objectif]);

  /** Le trajet sert à corriger les vitesses, puis il est oublié. Sans réseau il est perdu : rien n'est gardé sur le téléphone. */
  const envoyerTrajet = useCallback(() => {
    const points = trajet.current;
    trajet.current = points.slice(-1);
    if (points.length > 1) appeler("/api/trajets", { method: "POST", json: { points } }).catch(() => undefined);
  }, []);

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
    changement.current = false;
    if (!("geolocation" in navigator)) {
      const t = setTimeout(() => setEtat((e) => ({ ...e, erreurGps: "Ce téléphone ne donne pas sa position." })), 0);
      return () => clearTimeout(t);
    }
    const id = navigator.geolocation.watchPosition(
      (g) => {
        if (changement.current) return;
        const p: Position = [g.coords.longitude, g.coords.latitude];
        const precis = g.coords.accuracy <= PRECISION_MAX_M;
        // Jamais au-delà de l'arrêt suivant : sinon une rue empruntée deux fois ferait sauter des arrêts.
        const cible = objectifRef.current ?? it.longueur;
        const { s, ecartM } = projeter(it, p, Math.max(0, sRef.current - 30), cible + 1);
        if (precis && Math.abs(cible - s) > PRES_ARRET_M) trajet.current.push({ p, t: g.timestamp / 1000 });
        else envoyerTrajet();
        if (trajet.current.length >= ENVOI_POINTS) envoyerTrajet();
        sRef.current = s;
        const v = g.coords.speed !== null && g.coords.speed >= 0 ? g.coords.speed * 3.6 : 0;
        setEtat((e) => ({ ...e, s, position: p, cap: g.coords.heading ?? capA(it, s), capMarche: v >= reglagesRecalcul.vitesseMinCapKmh && Number.isFinite(g.coords.heading) ? g.coords.heading : null, vitesseKmh: Math.round(v), ecartM, horsTrace: !precis ? e.horsTrace : ecartM > SEUIL_HORS_ITINERAIRE_M ? e.horsTrace + 1 : 0, erreurGps: null }));
      },
      (err) => setEtat((e) => ({ ...e, erreurGps: err.code === 1 ? "Position refusée : autorisez-la dans le navigateur." : "Position introuvable pour l'instant." })),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
    );
    return () => {
      navigator.geolocation.clearWatch(id);
      envoyerTrajet();
    };
  }, [it, source, depart, envoyerTrajet]);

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

  /** Nouvel itinéraire calculé depuis la position actuelle : on repart de son début. */
  const recommencer = useCallback(() => {
    sRef.current = 0;
    changement.current = true;
    setDepart((n) => n + 1);
    setEtat((e) => ({ ...e, s: 0, ecartM: 0, horsTrace: 0 }));
  }, []);

  return { etat, pause, reprendre, recommencer };
}
