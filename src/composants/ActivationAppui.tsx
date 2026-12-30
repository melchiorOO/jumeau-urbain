"use client";
// Safari sur iPhone n'applique l'état « appuyé » (:active) que si la page écoute les touchers :
// un écouteur vide suffit pour que les boutons s'enfoncent sous le doigt.
import { useEffect } from "react";

export function ActivationAppui() {
  useEffect(() => {
    const rien = () => undefined;
    document.addEventListener("touchstart", rien, { passive: true });
    return () => document.removeEventListener("touchstart", rien);
  }, []);
  return null;
}
