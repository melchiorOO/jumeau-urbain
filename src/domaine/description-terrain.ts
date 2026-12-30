// Ce que l'agent dit du vrai problème (écrit ou dicté) → correction de la fiche.
// SIMULATION : des règles de mots, aucune IA. L'écran le dit.
import { appliquerMotsSecurite, categorie, categorieParMots, normaliser, type CodeCategorie } from "./categories";

/** Objets de la rue, avec leur catégorie. `f` : féminin, pour accorder l'état. */
const objets: { mots: RegExp; nom: string; f: boolean; categorie: CodeCategorie }[] = [
  { mots: /\b(bouches?|plaques?) d egouts?\b|\begouts?\b/, nom: "Bouche d'égout", f: true, categorie: "eau_reseaux" },
  { mots: /\bcanalisations?\b/, nom: "Canalisation", f: true, categorie: "eau_reseaux" },
  { mots: /\blampadaires?\b/, nom: "Lampadaire", f: false, categorie: "eclairage" },
  { mots: /\bbancs?\b/, nom: "Banc", f: false, categorie: "mobilier" },
  { mots: /\bpanneaux?\b/, nom: "Panneau", f: false, categorie: "mobilier" },
  { mots: /\bbarrieres?\b/, nom: "Barrière", f: true, categorie: "mobilier" },
  { mots: /\bpotelets?\b|\bpoteaux?\b/, nom: "Poteau", f: false, categorie: "mobilier" },
  { mots: /\bpoubelles?\b/, nom: "Poubelle", f: true, categorie: "dechets" },
  { mots: /\bbranches?\b/, nom: "Branche", f: true, categorie: "espaces_verts" },
  { mots: /\barbres?\b/, nom: "Arbre", f: false, categorie: "espaces_verts" },
  { mots: /\btrottoirs?\b/, nom: "Trottoir", f: false, categorie: "voirie" },
  { mots: /\bnids? de poule\b/, nom: "Nid-de-poule", f: false, categorie: "voirie" },
  { mots: /\bchaussee\b|\broute\b/, nom: "Chaussée", f: true, categorie: "voirie" },
];

/** États possibles. `gravite` : minimum que cet état impose. */
const etats: { racine: string; m: string; f: string; gravite: number }[] = [
  { racine: "bancal", m: "bancal", f: "bancale", gravite: 4 },
  { racine: "instable", m: "instable", f: "instable", gravite: 4 },
  { racine: "descell", m: "descellé", f: "descellée", gravite: 4 },
  { racine: "ouvert", m: "ouvert", f: "ouverte", gravite: 5 },
  { racine: "effondre", m: "effondré", f: "effondrée", gravite: 5 },
  { racine: "arrach", m: "arraché", f: "arrachée", gravite: 3 },
  { racine: "tombe", m: "tombé", f: "tombée", gravite: 4 },
  { racine: "defonc", m: "défoncé", f: "défoncée", gravite: 3 },
  { racine: "casse", m: "cassé", f: "cassée", gravite: 3 },
  { racine: "fissur", m: "fissuré", f: "fissurée", gravite: 2 },
  { racine: "bouch", m: "bouché", f: "bouchée", gravite: 3 },
  { racine: "eteint", m: "éteint", f: "éteinte", gravite: 2 },
  { racine: "plein", m: "plein", f: "pleine", gravite: 2 },
];

export interface CorrectionTerrain {
  categorie?: CodeCategorie;
  gravite?: number;
  description: string;
}

/**
 * L'état est-il nié ou attribué au signalement d'origine (« n'est pas bouchée », « signalée bouchée ») ?
 * On regarde les trois mots qui le précèdent.
 */
function ecarte(mots: string[], k: number): boolean {
  const avant = mots.slice(Math.max(0, k - 3), k);
  return avant.some((m) => ["pas", "plus", "aucun", "aucune", "jamais"].includes(m) || m.startsWith("signal"));
}

export function analyserDescription(texte: string): CorrectionTerrain {
  const t = normaliser(texte);
  const mots = t.split(" ");
  const objet = objets.find((o) => o.mots.test(t));
  // « bouche » (d'égout) n'est pas « bouchée » : après normalisation, on exige la forme de l'adjectif.
  const estEtat = (mot: string, racine: string) => (racine === "bouch" ? /^bouchees?$/.test(mot) : mot.startsWith(racine));
  const etat = etats.find((e) => mots.some((m, k) => estEtat(m, e.racine) && !ecarte(mots, k)));
  const code = objet?.categorie ?? categorieParMots(texte)?.code;
  const court = texte.trim().replace(/\s+/g, " ");
  const description = objet && etat ? `${objet.nom} ${objet.f ? etat.f : etat.m}` : court.length > 80 ? `${court.slice(0, 79).trimEnd()}…` : court;
  // Sans état ni mot de sécurité, on ne touche pas à la gravité : l'agent la règle lui-même.
  const parMots = appliquerMotsSecurite(0, texte).gravite;
  const gravite = Math.max(etat?.gravite ?? 0, parMots);
  return { categorie: code && categorie(code) ? code : undefined, gravite: gravite || undefined, description: description.charAt(0).toUpperCase() + description.slice(1) };
}
