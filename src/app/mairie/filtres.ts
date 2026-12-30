// Filtre de la carte du jumeau : ouverts, à vérifier, tous.
import { estOuvert } from "@/domaine/statuts";
import type { IncidentVueAgent } from "@/client/useJumeau";

export type Filtre = "ouverts" | "a_verifier" | "tous";
export const libellesFiltre: { valeur: Filtre; libelle: string }[] = [
  { valeur: "ouverts", libelle: "Ouverts" },
  { valeur: "a_verifier", libelle: "À vérifier" },
  { valeur: "tous", libelle: "Tous" },
];

export const aVerifier = (i: IncidentVueAgent) => estOuvert(i.statut) && (i.aReverifier || i.statut === "a_verifier" || i.statut === "peut_etre_repare");

export function filtrer(liste: IncidentVueAgent[], f: Filtre) {
  if (f === "ouverts") return liste.filter((i) => estOuvert(i.statut));
  if (f === "a_verifier") return liste.filter(aVerifier);
  return liste.filter((i) => i.statut !== "rejete");
}
