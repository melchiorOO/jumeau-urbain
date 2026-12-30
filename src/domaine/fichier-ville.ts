// Format « une ville, un fichier » (section 6 de la mission).
// Ce schéma sert partout : générateur, import en trois clics, chargement au démarrage.
// Il est volontairement tolérant sur les propriétés en plus, strict sur ce dont le code a besoin.
import { z } from "zod";

const position = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);

export const schemaVilleJson = z.object({
  format: z.literal("1.0"),
  nom: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9-]+$/, "le slug ne contient que des minuscules, chiffres et tirets"),
  code_insee: z.string().regex(/^[0-9AB]{5}$/),
  code_departement: z.string().min(2).max(3),
  code_epci: z.string().nullable(),
  population: z.number().int().nonnegative().nullable(),
  centre: position,
  emprise: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  zone_demo: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  fuseau: z.string().default("Europe/Paris"),
  sources: z.array(
    z.object({
      nom: z.string(),
      url: z.string(),
      recupere_le: z.string(),
      licence: z.string(),
      remarque: z.string().optional(),
    }),
  ),
  manques: z.array(z.string()).default([]),
});
export type VilleJson = z.infer<typeof schemaVilleJson>;

const ligne = z.object({
  type: z.literal("LineString"),
  coordinates: z.array(position).min(2),
});
const point = z.object({ type: z.literal("Point"), coordinates: position });
const polygone = z.object({
  type: z.enum(["Polygon", "MultiPolygon"]),
  coordinates: z.array(z.any()).min(1),
});

export const schemaTroncon = z.object({
  type: z.literal("Feature"),
  geometry: ligne,
  properties: z.object({
    id: z.string().min(1),
    nom: z.string().nullable(),
    categorie_voie: z.string(),
    sens_unique: z.union([z.literal(0), z.literal(1), z.literal(-1)]),
    voie_departementale: z.boolean(),
    longueur_m: z.number().nonnegative(),
    de: z.string(),
    a: z.string(),
    zone_demo: z.boolean().optional(),
    vitesse_max_kmh: z.number().positive().optional(), // absent : inconnue
    acces_restreint: z.boolean().optional(), // voie privée ou interdite aux véhicules
  }),
});
export type Troncon = z.infer<typeof schemaTroncon>;

export const typesEquipement = [
  "ecole",
  "gymnase",
  "piscine",
  "hopital",
  "mairie",
  "arret_bus",
  "lampadaire",
] as const;
export type TypeEquipement = (typeof typesEquipement)[number];

export const schemaEquipement = z.object({
  type: z.literal("Feature"),
  geometry: point,
  properties: z.object({
    id: z.string().min(1),
    nom: z.string().nullable(),
    type: z.enum(typesEquipement),
    source: z.string(),
    sensible: z.boolean(),
  }),
});
export type Equipement = z.infer<typeof schemaEquipement>;

export const schemaObstacle = z.object({
  type: z.literal("Feature"),
  geometry: point,
  properties: z.object({ id: z.string(), nature: z.string() }),
});

const collection = <T extends z.ZodTypeAny>(f: T) =>
  z.object({ type: z.literal("FeatureCollection"), features: z.array(f) });

export const schemaTroncons = collection(schemaTroncon);
export const schemaEquipements = collection(schemaEquipement);
export const schemaObstacles = collection(schemaObstacle);
export const schemaContour = z.object({ type: z.literal("Feature"), geometry: polygone, properties: z.any() });

export const schemaOrganismes = z.object({
  organismes: z.array(
    z.object({
      id: z.string().min(1),
      nom: z.string().min(1),
      type: z.string(),
      parent: z.string().nullable(),
      contact: z.string().nullable().optional(),
      a_confirmer: z.boolean().optional(),
    }),
  ),
  regles: z.array(
    z.object({
      categorie: z.string(),
      si: z.record(z.string(), z.union([z.boolean(), z.string(), z.number()])).optional(),
      vers: z.string(),
      a_confirmer: z.boolean().optional(),
    }),
  ),
  par_defaut: z.string(),
});
export type Organismes = z.infer<typeof schemaOrganismes>;

/** Fichiers attendus dans un dossier ou un zip de ville. */
export const fichiersVille = {
  ville: "ville.json",
  contour: "contour.geojson",
  troncons: "troncons.geojson",
  equipements: "equipements.geojson",
  arrets: "arrets.geojson",
  obstacles: "obstacles.geojson",
  organismes: "organismes.json",
  lisezmoi: "LISEZMOI.md",
} as const;

export interface DonneesVille {
  ville: VilleJson;
  contour: z.infer<typeof schemaContour>;
  troncons: z.infer<typeof schemaTroncons>;
  equipements: z.infer<typeof schemaEquipements>;
  arrets: z.infer<typeof schemaEquipements>;
  obstacles: z.infer<typeof schemaObstacles>;
  organismes: Organismes;
}

/** Valide un ensemble de fichiers texte déjà lus. Renvoie des erreurs en français, lisibles. */
export function validerFichiersVille(
  textes: Partial<Record<keyof typeof fichiersVille, string>>,
): { ok: true; donnees: DonneesVille } | { ok: false; erreurs: string[] } {
  const erreurs: string[] = [];
  const lire = <T>(cle: keyof typeof fichiersVille, schema: z.ZodType<T>): T | undefined => {
    const texte = textes[cle];
    if (texte === undefined) {
      erreurs.push(`Fichier manquant : ${fichiersVille[cle]}`);
      return undefined;
    }
    let brut: unknown;
    try {
      brut = JSON.parse(texte);
    } catch {
      erreurs.push(`${fichiersVille[cle]} n'est pas un JSON valide.`);
      return undefined;
    }
    const r = schema.safeParse(brut);
    if (!r.success) {
      const premiers = r.error.issues.slice(0, 3).map((i) => `${i.path.join(".") || "(racine)"} : ${i.message}`);
      erreurs.push(`${fichiersVille[cle]} ne respecte pas le format. ${premiers.join(" ; ")}`);
      return undefined;
    }
    return r.data;
  };
  const ville = lire("ville", schemaVilleJson);
  const contour = lire("contour", schemaContour);
  const troncons = lire("troncons", schemaTroncons);
  const equipements = lire("equipements", schemaEquipements);
  const arrets = lire("arrets", schemaEquipements);
  const obstacles = lire("obstacles", schemaObstacles);
  const organismes = lire("organismes", schemaOrganismes);
  if (organismes) {
    const ids = new Set(organismes.organismes.map((o) => o.id));
    for (const r of organismes.regles) if (!ids.has(r.vers)) erreurs.push(`organismes.json : la règle « ${r.categorie} » pointe vers « ${r.vers} », qui n'existe pas.`);
    if (!ids.has(organismes.par_defaut)) erreurs.push(`organismes.json : l'organisme par défaut « ${organismes.par_defaut} » n'existe pas.`);
  }
  if (troncons && troncons.features.length === 0) erreurs.push("troncons.geojson ne contient aucune rue.");
  if (erreurs.length || !ville || !contour || !troncons || !equipements || !arrets || !obstacles || !organismes) {
    return { ok: false, erreurs };
  }
  return { ok: true, donnees: { ville, contour, troncons, equipements, arrets, obstacles, organismes } };
}
