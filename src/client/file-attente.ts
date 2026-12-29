"use client";
// Actions de l'agent faites sans réseau : gardées sur le téléphone, renvoyées dès que le réseau revient.
import { appeler, ErreurAppel } from "./api";

const CLE = "ju_file_attente";
const EVENEMENT = "ju-file-attente";

interface Action {
  url: string;
  method: string;
  json: unknown;
  libelle: string;
  date: string;
}

function lire(): Action[] {
  try {
    return JSON.parse(localStorage.getItem(CLE) ?? "[]");
  } catch {
    return [];
  }
}
function ecrire(l: Action[]) {
  localStorage.setItem(CLE, JSON.stringify(l));
  window.dispatchEvent(new Event(EVENEMENT));
}

export function nombreEnAttente() {
  return typeof window === "undefined" ? 0 : lire().length;
}

/** Envoie l'action ; sans réseau, la met de côté et renvoie « en_attente » au lieu d'échouer. */
export async function envoyerOuGarder<T>(url: string, method: string, json: unknown, libelle: string): Promise<{ etat: "envoye"; data: T } | { etat: "en_attente" }> {
  try {
    return { etat: "envoye", data: await appeler<T>(url, { method, json }) };
  } catch (e) {
    if (!(e instanceof ErreurAppel) || e.status !== 0) throw e;
    ecrire([...lire(), { url, method, json, libelle, date: new Date().toISOString() }]);
    return { etat: "en_attente" };
  }
}

/** Renvoie la file dans l'ordre. Une action refusée par le serveur (déjà faite, interdite) est abandonnée. */
export async function viderFile(): Promise<{ envoyes: number; refuses: string[] }> {
  let envoyes = 0;
  const refuses: string[] = [];
  for (const a of lire()) {
    try {
      await appeler(a.url, { method: a.method, json: a.json });
      envoyes++;
    } catch (e) {
      if (e instanceof ErreurAppel && e.status === 0) break; // toujours pas de réseau : on garde le reste
      refuses.push(`${a.libelle} : ${(e as Error).message}`);
    }
    ecrire(lire().slice(1));
  }
  return { envoyes, refuses };
}

export function surChangement(f: () => void) {
  window.addEventListener(EVENEMENT, f);
  window.addEventListener("online", f);
  return () => {
    window.removeEventListener(EVENEMENT, f);
    window.removeEventListener("online", f);
  };
}
