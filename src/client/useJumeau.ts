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
  const demande = useRef(0);
  const recue = useRef(0);

  const rafraichir = useCallback(async () => {
    const numero = ++demande.current;
    try {
      const r = await appeler<Reponse>(`/api/incidents${version.current ? `?version=${encodeURIComponent(version.current)}` : ""}`);
      if (numero < recue.current) return; // réponse en retard : une plus récente est déjà affichée
      recue.current = numero;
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
    // La demande suivante attend la réponse : rien ne s'empile si le réseau est lent. Page cachée : pause.
    let arrete = false;
    let minuteur: ReturnType<typeof setTimeout>;
    const boucle = async () => {
      if (!document.hidden) await rafraichir();
      if (!arrete) minuteur = setTimeout(boucle, INTERVALLE_MS);
    };
    const auRetour = () => {
      if (!document.hidden) void rafraichir();
    };
    minuteur = setTimeout(boucle, 0);
    document.addEventListener("visibilitychange", auRetour);
    return () => {
      arrete = true;
      clearTimeout(minuteur);
      document.removeEventListener("visibilitychange", auRetour);
    };
  }, [actif, rafraichir]);

  return { incidents, sante, nouveaux, erreur, charge, rafraichir };
}
