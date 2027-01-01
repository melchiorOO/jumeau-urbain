// Type précis d'un incident (« Nid-de-poule », « Petite fuite d'eau »…) lu dans ses mots, et la mission
// qui va avec : une phrase à l'infinitif, sans liste de matériel (l'agent s'adapte).
import { categorie, categorieParMots, normaliser } from "./categories";

interface TypeIncident {
  libelle: string;
  categorie: string;
  motif: RegExp; // appliqué au texte normalisé (minuscules, sans accents)
  mission: string;
}

// Du plus précis au plus général : le premier motif reconnu gagne.
const types: TypeIncident[] = [
  { libelle: "Nid-de-poule", categorie: "voirie", motif: /\bnids? de poule|\btrous?\b/, mission: "Reboucher le nid-de-poule" },
  { libelle: "Trottoir défoncé", categorie: "voirie", motif: /\btrottoirs? (defonce|abime|casse)|\bpaves? descelle/, mission: "Remettre le trottoir en état" },
  { libelle: "Fissure", categorie: "voirie", motif: /\bfissure/, mission: "Combler la fissure" },
  { libelle: "Bouche d'égout", categorie: "eau_reseaux", motif: /\begouts?\b|\bregards?\b|\bplaques?\b/, mission: "Sécuriser et remettre en état la bouche d'égout" },
  { libelle: "Fuite d'eau", categorie: "eau_reseaux", motif: /\bfuites?\b/, mission: "Arrêter la fuite d'eau" },
  { libelle: "Branche tombée", categorie: "espaces_verts", motif: /\bbranches?\b|\barbres? tombe/, mission: "Dégager la branche" },
  { libelle: "Haie qui déborde", categorie: "espaces_verts", motif: /\bhaies?\b/, mission: "Tailler la haie" },
  { libelle: "Dépôt sauvage", categorie: "dechets", motif: /\bdepots?\b|\bencombrants?\b|\bsacs?\b/, mission: "Enlever le dépôt" },
  { libelle: "Poubelle pleine", categorie: "dechets", motif: /\bpoubelles?\b/, mission: "Vider la poubelle" },
  { libelle: "Tag", categorie: "tags", motif: /\btags?\b|\bgraffitis?\b/, mission: "Nettoyer le tag" },
  { libelle: "Affichage sauvage", categorie: "tags", motif: /\baffich/, mission: "Retirer les affiches" },
  { libelle: "Lampadaire", categorie: "eclairage", motif: /\blampadaires?\b/, mission: "Réparer le lampadaire" },
  { libelle: "Banc cassé", categorie: "mobilier", motif: /\bbancs?\b/, mission: "Réparer le banc" },
];

const missionsParCategorie: Record<string, string> = {
  voirie: "Réparer la chaussée ou le trottoir",
  dechets: "Ramasser les déchets",
  tags: "Nettoyer la surface",
  eclairage: "Remettre l'éclairage en marche",
  mobilier: "Réparer le mobilier",
  espaces_verts: "Dégager la végétation",
  eau_reseaux: "Réparer le réseau",
  nuisances: "Trouver l'origine de la gêne",
};

function trouver(description: string, code: string) {
  const t = normaliser(description);
  return types.find((x) => x.categorie === code && x.motif.test(t));
}

/** Nom sous lequel l'incident est rangé dans l'onglet « Catégories ». */
export function typePrecis(i: { description: string; categorie: string }): string {
  return trouver(i.description, i.categorie)?.libelle ?? categorie(i.categorie)?.libelle ?? "À classer";
}

/** Ce que l'agent doit faire, en une phrase courte. */
export function missionDe(i: { description: string; categorie: string }): string {
  return trouver(i.description, i.categorie)?.mission ?? missionsParCategorie[i.categorie] ?? "Vérifier sur place";
}

/** Classe une demande écrite : le type précis d'abord, sinon les mots de la catégorie. null : rien de reconnu. */
export function classerTexte(texte: string): { categorie: string; libelle: string } | null {
  const t = normaliser(texte);
  const precis = types.find((x) => x.motif.test(t));
  if (precis) return { categorie: precis.categorie, libelle: precis.libelle };
  const devine = categorieParMots(texte);
  return devine && { categorie: devine.code, libelle: categorie(devine.code)!.libelle };
}
