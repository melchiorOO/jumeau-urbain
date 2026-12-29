"use client";
// Position de l'agent : GPS du téléphone, ou trajet simulé le long d'une ligne (démonstration sans sortir).
import { useCallback, useEffect, useRef, useState } from "react";
import { distanceM, longueurLigneM, pointSurLigne, type Position } from "@/domaine/geo";
import { vitesseKmh } from "@/domaine/passages";

export interface EtatPosition {
  position: Position;
  vitesseKmh: number | null;
  precisionM: number | null;
  simulee: boolean;
}

/** Simulation : 12 m tous les 0,4 s (accéléré), annoncée comme de la marche à 5 km/h. */
const PAS_SIMULATION_M = 12;
const INTERVALLE_SIMULATION_MS = 400;
const VITESSE_SIMULEE_KMH = 5;

export function usePosition() {
  const [etat, setEtat] = useState<EtatPosition | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [mode, setMode] = useState<"arret" | "gps" | "simulation">("arret");
  const [progression, setProgression] = useState(0);
  const surveillance = useRef<number | null>(null);
  const minuteur = useRef<ReturnType<typeof setInterval> | null>(null);
  const enPause = useRef(false);
  const precedent = useRef<{ p: Position; t: number } | null>(null);

  const arreter = useCallback(() => {
    if (surveillance.current !== null) navigator.geolocation.clearWatch(surveillance.current);
    if (minuteur.current) clearInterval(minuteur.current);
    surveillance.current = null;
    minuteur.current = null;
    setMode("arret");
  }, []);

  const activerGps = useCallback(() => {
    arreter();
    if (!("geolocation" in navigator)) {
      setErreur("Ce navigateur ne donne pas la position. Utilisez « Simuler un trajet ».");
      return;
    }
    setErreur(null);
    setMode("gps");
    surveillance.current = navigator.geolocation.watchPosition(
      (g) => {
        const p: Position = [g.coords.longitude, g.coords.latitude];
        const t = g.timestamp;
        // Vitesse donnée par le téléphone, sinon calculée entre deux positions.
        let v = g.coords.speed !== null && g.coords.speed >= 0 ? g.coords.speed * 3.6 : null;
        if (v === null && precedent.current) v = vitesseKmh(distanceM(precedent.current.p, p), t - precedent.current.t);
        precedent.current = { p, t };
        setEtat({ position: p, vitesseKmh: v, precisionM: g.coords.accuracy ?? null, simulee: false });
      },
      (e) => {
        setErreur(e.code === e.PERMISSION_DENIED ? "Position refusée. Autorisez-la dans les réglages du navigateur, ou utilisez « Simuler un trajet »." : "Position introuvable pour l'instant (intérieur ou signal faible).");
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  }, [arreter]);

  const simuler = useCallback(
    (ligne: Position[]) => {
      arreter();
      if (ligne.length < 2) {
        setErreur("Rien à parcourir : il faut une tournée ou des incidents ouverts.");
        return;
      }
      setErreur(null);
      setMode("simulation");
      const total = longueurLigneM(ligne);
      let parcouru = 0;
      setEtat({ position: ligne[0], vitesseKmh: VITESSE_SIMULEE_KMH, precisionM: 5, simulee: true });
      minuteur.current = setInterval(() => {
        if (enPause.current) return;
        parcouru = Math.min(total, parcouru + PAS_SIMULATION_M);
        setProgression(total ? parcouru / total : 1);
        setEtat({ position: pointSurLigne(ligne, total ? parcouru / total : 1), vitesseKmh: VITESSE_SIMULEE_KMH, precisionM: 5, simulee: true });
        if (parcouru >= total && minuteur.current) {
          clearInterval(minuteur.current);
          minuteur.current = null;
          setMode("arret");
        }
      }, INTERVALLE_SIMULATION_MS);
    },
    [arreter],
  );

  useEffect(() => arreter, [arreter]);

  const mettreEnPause = useCallback((p: boolean) => {
    enPause.current = p;
  }, []);

  return { etat, erreur, mode, progression, activerGps, simuler, arreter, mettreEnPause };
}
