"use client";
// Données du jumeau, rafraîchies toutes les 4 secondes (un nouveau signalement apparaît en moins de 5 s).
import { useCallback, useEffect, useRef, useState } from "react";
import { appeler } from "./api";
import type { IncidentVueAgent } from "@/serveur/vues";
import type { SanteTroncon } from "@/domaine/jumeau";

export type { IncidentVueAgent };

interface Reponse {
  inchange: boolean;
  version: string;
  maintenant?: string;
  incidents?: IncidentVueAgent[];
  sante?: Record<string, SanteTroncon>;
}

export const INTERVALLE_MS = 4000;

export function useJumeau(actif = true) {
  const [incidents, setIncidents] = useState<IncidentVueAgent[]>([]);
  const [sante, setSante] = useState<Record<string, SanteTroncon>>({});
  const [nouveaux, setNouveaux] = useState<string[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [charge, setCharge] = useState(false);
  const version = useRef<string | null>(null);
  const connus = useRef<Set<string> | null>(null);

  const rafraichir = useCallback(async () => {
    try {
      const r = await appeler<Reponse>(`/api/incidents${version.current ? `?version=${encodeURIComponent(version.current)}` : ""}`);
      setErreur(null);
      if (r.inchange || !r.incidents) return;
      version.current = r.version;
      if (connus.current) {
        const ajoutes = r.incidents.filter((i) => !connus.current!.has(i.id)).map((i) => i.id);
        if (ajoutes.length) setNouveaux(ajoutes);
      }
      connus.current = new Set(r.incidents.map((i) => i.id));
      setIncidents(r.incidents);
      setSante(r.sante ?? {});
      setCharge(true);
    } catch (e) {
      setErreur((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (!actif) return;
    const premier = setTimeout(rafraichir, 0);
    const t = setInterval(rafraichir, INTERVALLE_MS);
    return () => {
      clearTimeout(premier);
      clearInterval(t);
    };
  }, [actif, rafraichir]);

  return { incidents, sante, nouveaux, erreur, charge, rafraichir };
}
