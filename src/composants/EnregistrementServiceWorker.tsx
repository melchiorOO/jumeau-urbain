"use client";
// Enregistre le service worker (PWA) : page hors ligne et installation sur l'écran d'accueil.
import { useEffect } from "react";

export function EnregistrementServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* sans service worker, le site marche quand même, simplement sans mode hors ligne */
    });
  }, []);
  return null;
}
