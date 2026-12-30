// Appel HTTP vers un fournisseur d'IA : délai maximal et un seul nouvel essai (section 9).
import { reglagesIa } from "../config/reglages";
import { schemaReponseIa, type ResultatAnalyse } from "./analyse";

/** Réponse d'erreur du fournisseur. Une clé refusée ou une demande invalide le resterait au second essai. */
export class ErreurFournisseur extends Error {
  constructor(fournisseur: string, readonly status: number) {
    super(`${fournisseur} ${status}`);
  }
  get passagere() {
    return this.status === 408 || this.status === 429 || this.status >= 500;
  }
}

export async function avecDelaiEtUnEssai<T>(fn: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const { delaiEssaiMs, delaiTotalMs, pauseAvantNouvelEssaiMs } = reglagesIa;
  const fin = Date.now() + delaiTotalMs;
  const essayer = () => fn(AbortSignal.timeout(Math.max(1, Math.min(delaiEssaiMs, fin - Date.now()))));
  try {
    return await essayer();
  } catch (e) {
    if (e instanceof ErreurFournisseur && !e.passagere) throw e;
    await new Promise((r) => setTimeout(r, pauseAvantNouvelEssaiMs));
    return essayer();
  }
}

/** La réponse du modèle est validée par un schéma : rien n'entre dans le jumeau sans être conforme. */
export function lireReponseModele(texte: string, fournisseur: "gemini" | "mistral"): ResultatAnalyse {
  const nettoye = texte.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
  const r = schemaReponseIa.safeParse(JSON.parse(nettoye));
  if (!r.success) throw new Error("Réponse du modèle non conforme au schéma");
  return { ...r.data, fournisseur, simulee: false };
}
