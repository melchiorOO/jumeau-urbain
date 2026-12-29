// Appel HTTP vers un fournisseur d'IA : délai maximal et un seul nouvel essai (section 9).
import { schemaReponseIa, type ResultatAnalyse } from "./analyse";

export const DELAI_MS = 20_000;

export async function avecDelaiEtUnEssai<T>(fn: (signal: AbortSignal) => Promise<T>): Promise<T> {
  let derniere: unknown;
  for (let essai = 0; essai < 2; essai++) {
    const ctrl = new AbortController();
    const minuteur = setTimeout(() => ctrl.abort(), DELAI_MS);
    try {
      return await fn(ctrl.signal);
    } catch (e) {
      derniere = e;
    } finally {
      clearTimeout(minuteur);
    }
  }
  throw derniere instanceof Error ? derniere : new Error(String(derniere));
}

/** La réponse du modèle est validée par un schéma : rien n'entre dans le jumeau sans être conforme. */
export function lireReponseModele(texte: string, fournisseur: "gemini" | "mistral"): ResultatAnalyse {
  const nettoye = texte.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
  const r = schemaReponseIa.safeParse(JSON.parse(nettoye));
  if (!r.success) throw new Error("Réponse du modèle non conforme au schéma");
  return { ...r.data, fournisseur, simulee: false };
}
