// Catégories d'incidents, gravité de base, mots de sécurité (section 9).
export const categories = [
  { code: "voirie", libelle: "Chaussée ou trottoir abîmé", court: "Voirie", graviteBase: 3, motsCles: ["trou", "nid", "chaussee", "trottoir", "fissure", "bitume", "route", "goudron", "pave", "affaissement"] },
  { code: "dechets", libelle: "Déchets ou poubelle", court: "Déchets", graviteBase: 2, motsCles: ["poubelle", "dechet", "ordure", "sac", "encombrant", "depot", "deborde", "detritus", "benne"] },
  { code: "tags", libelle: "Tag ou affichage sauvage", court: "Tags", graviteBase: 1, motsCles: ["tag", "graffiti", "affiche", "peinture", "inscription"] },
  { code: "eclairage", libelle: "Éclairage public", court: "Éclairage", graviteBase: 2, motsCles: ["lampadaire", "eclairage", "lumiere", "ampoule", "eteint", "allume", "noir", "vitrine"] },
  { code: "mobilier", libelle: "Mobilier urbain ou signalisation", court: "Mobilier", graviteBase: 2, motsCles: ["banc", "panneau", "barriere", "poteau", "signalisation", "abribus", "potelet", "feu"] },
  { code: "espaces_verts", libelle: "Arbre ou végétation", court: "Espaces verts", graviteBase: 2, motsCles: ["arbre", "branche", "herbe", "haie", "vegetation", "racine", "pelouse"] },
  { code: "eau_reseaux", libelle: "Fuite, égout ou câble", court: "Eau et réseaux", graviteBase: 4, motsCles: ["fuite", "eau", "egout", "cable", "canalisation", "inondation", "bouche", "regard", "plaque"] },
  { code: "nuisances", libelle: "Odeur ou pollution lumineuse", court: "Nuisances", graviteBase: 1, motsCles: ["odeur", "pue", "pollution", "fumee", "lumineuse"] },
] as const;

export type CodeCategorie = (typeof categories)[number]["code"];
export const codesCategories = categories.map((c) => c.code) as [CodeCategorie, ...CodeCategorie[]];

export function categorie(code: string) {
  return categories.find((c) => c.code === code);
}

export const libellesGravite: Record<number, string> = {
  1: "gêne visuelle",
  2: "gêne d'usage",
  3: "risque modéré",
  4: "risque de blessure",
  5: "danger immédiat",
};

/** Minuscules, sans accents ni ponctuation : pour comparer des mots écrits vite sur un téléphone. */
export function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Mots de sécurité : ils fixent une gravité MINIMALE. Ils ne la font jamais baisser. */
export const motsSecurite: { expression: string; graviteMin: number }[] = [
  { expression: "cable", graviteMin: 4 },
  { expression: "fil electrique", graviteMin: 4 },
  { expression: "cable a terre", graviteMin: 5 },
  { expression: "gaz", graviteMin: 5 },
  { expression: "odeur de gaz", graviteMin: 5 },
  { expression: "fuite", graviteMin: 4 },
  { expression: "plaque ouverte", graviteMin: 5 },
  { expression: "plaque d egout ouverte", graviteMin: 5 },
  { expression: "bouche ouverte", graviteMin: 5 },
  { expression: "arbre tombe", graviteMin: 5 },
  { expression: "arbre sur la route", graviteMin: 5 },
  { expression: "feu en panne", graviteMin: 5 },
  { expression: "feu rouge en panne", graviteMin: 5 },
  { expression: "electrocution", graviteMin: 5 },
  { expression: "effondrement", graviteMin: 5 },
  { expression: "trou profond", graviteMin: 4 },
  { expression: "chute", graviteMin: 4 },
  { expression: "blesse", graviteMin: 4 },
  { expression: "dangereux", graviteMin: 4 },
  { expression: "danger", graviteMin: 4 },
];

/**
 * Dangers décrits par une phrase plutôt que par un mot fixe (« la chaussée s'est effondrée »). Lus dans le texte normalisé.
 * Entre le sujet et le problème, quelques mots au plus, jamais « pas » ni « plus » : « pas effondrée » n'est pas une alerte.
 */
const ENTRE = "(?: (?!pas |plus )[a-z0-9]+){0,4}";
const PANNE = "(?:(?:ne |n )?(?:marche|marchent|fonctionne|fonctionnent) (?:pas|plus)|en panne|hors service|eteints?|casses?|hs)";
export const phrasesSecurite: { expression: string; motif: RegExp; graviteMin: number }[] = [
  { expression: "feu de circulation en panne", motif: new RegExp(`\\bfeux? (?:tricolores?|rouges?|pietons?|de circulation|de signalisation)${ENTRE} ${PANNE}\\b|\\bfeux? ${PANNE}\\b`), graviteMin: 5 },
  { expression: "effondré", motif: new RegExp(`\\b(?:chaussee|route|rue|trottoir|sol|pont|mur|facade|toit|balcon)s?${ENTRE} (?:effondre|ecroule)e?s?\\b`), graviteMin: 5 },
  { expression: "arbre tombé", motif: /\barbres? (?:est|sont|vient de|viennent de) tombe[rs]?\b/, graviteMin: 5 },
  { expression: "plaque d'égout manquante", motif: /\b(?:plaque|bouche|regard)s?(?: d egouts?)?(?: (?:est|a ete|sont|ont ete))? (?:manquant|absent|enleve|vole|disparu|ouvert)e?s?\b/, graviteMin: 5 },
  { expression: "menace de tomber", motif: /\b(?:menace|menacent|risque|risquent) (?:ruine|(?:de |d )?(?:se |s )?(?:tomber|effondrer|ecrouler|ceder|rompre|decrocher|detacher|basculer|chuter))\b/, graviteMin: 4 },
  { expression: "panneau de priorité à terre", motif: new RegExp(`\\b(?:stop|cedez le passage|sens interdit)${ENTRE} (?:arrache|tombe|couche|manquant|absent|disparu|a terre|au sol)e?s?\\b`), graviteMin: 4 },
  { expression: "personne tombée", motif: /\bje suis tombee?\b|\bfailli tomber\b|\bfait tomber\b|\btombee?s? dans (?:un|le|ce) (?:\w+ )?trou\b/, graviteMin: 4 },
  { expression: "blessé ou dangereux", motif: /\bblessee?s?\b|\bdangereuses?\b/, graviteMin: 4 },
];

/** Cherche une expression comme suite de mots entiers dans un texte normalisé. */
function contient(texteNormalise: string, expression: string): boolean {
  return ` ${texteNormalise} `.includes(` ${expression} `) || ` ${texteNormalise} `.includes(` ${expression}s `);
}

export function graviteMinimaleParMots(texte: string): { graviteMin: number; mots: string[] } {
  const t = normaliser(texte);
  let graviteMin = 0;
  const mots: string[] = [];
  for (const m of motsSecurite)
    if (contient(t, m.expression)) {
      mots.push(m.expression);
      graviteMin = Math.max(graviteMin, m.graviteMin);
    }
  for (const p of phrasesSecurite)
    if (p.motif.test(t)) {
      mots.push(p.expression);
      graviteMin = Math.max(graviteMin, p.graviteMin);
    }
  // Danger 5 : un câble à terre, quelle que soit la formulation (« câble électrique à terre », « câble au sol », arraché…).
  const miseALaTerre = ["a terre", "au sol", "par terre", "arrache", "sectionne", "qui pend", "pendant", "tombe"];
  if (contient(t, "cable") && miseALaTerre.some((x) => contient(t, x))) {
    mots.push("cable a terre");
    graviteMin = Math.max(graviteMin, 5);
  }
  return { graviteMin, mots };
}

/** Applique les mots de sécurité : la gravité ne peut que monter. */
export function appliquerMotsSecurite(gravite: number, texte: string): { gravite: number; mots: string[] } {
  const { graviteMin, mots } = graviteMinimaleParMots(texte);
  return { gravite: Math.max(gravite, graviteMin), mots };
}

/** Demandes relevant de la police, que la plateforme ne traite pas. */
const motsPolice = ["tapage", "bruit de voisin", "voisin bruyant", "agression", "vol", "voleur", "deal", "drogue", "bagarre", "cambriolage", "stationnement genant", "voiture mal garee", "squat", "violence", "menace"];

/** « Une branche menace de tomber » est un danger, pas une menace. « Menace de mort » reste pour la police. */
const objetQuiMenace = /\bmenace(nt)? (ruine|(de |d )?(se |s )?(tomber|effondrer|ecrouler|ceder|rompre|casser|decrocher|detacher|basculer|chuter))\b/g;

export function relevePolice(texte: string): boolean {
  const t = normaliser(texte).replace(objetQuiMenace, " ");
  return motsPolice.some((m) => contient(t, m));
}

/** Catégorie devinée à partir des mots du texte libre (mode simulation). */
export function categorieParMots(texte: string): { code: CodeCategorie; occurrences: number } | null {
  const t = normaliser(texte);
  let meilleur: { code: CodeCategorie; occurrences: number } | null = null;
  for (const c of categories) {
    const n = c.motsCles.filter((m) => t.split(" ").some((mot) => mot.startsWith(m))).length;
    if (n > 0 && (!meilleur || n > meilleur.occurrences)) meilleur = { code: c.code, occurrences: n };
  }
  return meilleur;
}
