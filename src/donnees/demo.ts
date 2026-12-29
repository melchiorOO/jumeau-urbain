// Données de démonstration (section 10) : environ 300 incidents sur 6 mois, positions sur de vrais tronçons,
// situations fictives. Tout porte origine « synthetique ». Graine fixe : mêmes données à chaque chargement.
// On n'accuse personne : aucun nom de commerce, d'école ou d'équipement dans les textes.
import { and, eq, inArray, sql } from "drizzle-orm";
import { schema, type Base } from "./db";
import { generateur, type Generateur } from "../domaine/alea";
import { categorie as infoCategorie, type CodeCategorie } from "../domaine/categories";
import { pointSurLigne, dansEmprise, type Position } from "../domaine/geo";
import { journaliser, nouvelId, rattacherSignalement, scoreIncident, type Incident } from "../serveur/incidents";
import type { VilleChargee } from "../serveur/ville";

export const GRAINE_DEMO = 20270113;
const JOUR = 86_400_000;

const textes: Record<CodeCategorie, string[]> = {
  voirie: ["Trou dans la chaussée", "Nid-de-poule", "Trottoir défoncé", "Fissure sur la route", "Pavés descellés"],
  dechets: ["Poubelle pleine", "Sacs déposés au pied du conteneur", "Encombrant sur le trottoir", "Dépôt sauvage", "Poubelle qui déborde"],
  tags: ["Tag sur un mur", "Affichage sauvage", "Graffiti sur un panneau"],
  eclairage: ["Lampadaire éteint", "Lampadaire qui clignote", "Rue sans lumière"],
  mobilier: ["Banc cassé", "Panneau tordu", "Potelet arraché", "Barrière abîmée"],
  espaces_verts: ["Branche basse", "Haie qui déborde sur le trottoir", "Racines qui soulèvent le trottoir"],
  eau_reseaux: ["Petite fuite d'eau", "Bouche d'égout bouchée", "Regard qui sent mauvais"],
  nuisances: ["Mauvaise odeur persistante", "Éclairage trop fort la nuit"],
};

const poidsCategories = [
  ["dechets", 30], ["voirie", 25], ["tags", 12], ["eclairage", 10], ["mobilier", 8], ["espaces_verts", 8], ["eau_reseaux", 4], ["nuisances", 3],
] as const;

function pointSurTroncon(rng: Generateur, t: VilleChargee["troncons"]["features"][number]): Position {
  const p = pointSurLigne(t.geometry.coordinates as Position[], 0.15 + 0.7 * rng.nombre());
  // Petit décalage (quelques mètres) : un signalement n'est jamais pile sur l'axe.
  return [p[0] + (rng.nombre() - 0.5) * 0.00004, p[1] + (rng.nombre() - 0.5) * 0.00003];
}

interface Contexte {
  db: Base;
  v: VilleChargee;
  rng: Generateur;
  maintenant: number;
}

async function signaler(c: Contexte, cat: string, pos: Position, date: number, texte: string, gravite: number, confiance = 0.85, navigateur?: string) {
  const id = nouvelId();
  const iso = new Date(date).toISOString();
  await c.db.insert(schema.signalements).values({
    id, ville: c.v.slug, texte, lon: pos[0], lat: pos[1], sourcePosition: "navigateur", navigateurId: navigateur ?? `demo-${c.rng.entier(1, 1e9)}`,
    categorieIa: cat, categorieConfirmee: cat, origine: "synthetique", traitement: "enregistre", creeLe: iso,
    reponseIa: { simulee: true, categorie: cat, gravite, confiance, note: "donnée de démonstration" },
  });
  return rattacherSignalement(c.db, c.v, id, cat, { gravite, confiance, description: texte, raison_gravite: "Donnée de démonstration.", simulee: true }, iso);
}

async function majIncident(c: Contexte, inc: Incident, champs: Partial<Incident>, type: string, auteur: "agent" | "mairie" | "habitant" | "systeme", date: number, details?: unknown) {
  const iso = new Date(date).toISOString();
  const apres = { ...inc, ...champs, majLe: iso };
  if (champs.gravite !== undefined) {
    const s = scoreIncident(apres, new Date(date));
    apres.score = s.score;
    apres.explication = s.explication;
  }
  const { id, ...reste } = apres;
  await c.db.update(schema.incidents).set(reste).where(eq(schema.incidents.id, id));
  await journaliser(c.db, apres, type, auteur, details, iso);
  return apres;
}

async function resoudre(c: Contexte, inc: Incident, dateResolution: number) {
  const prise = Math.max(new Date(inc.creeLe).getTime() + JOUR / 4, dateResolution - c.rng.entier(1, 3) * JOUR);
  const i2 = await majIncident(c, inc, { statut: "pris_en_charge" }, "pris_en_charge", "agent", Math.min(prise, dateResolution - 3600_000));
  return majIncident(c, i2, { statut: "resolu", resoluLe: new Date(dateResolution).toISOString() }, "repare", "agent", dateResolution);
}

export async function chargerDemo(db: Base, v: VilleChargee, graine = GRAINE_DEMO, maintenant = Date.now()) {
  const rng = generateur(graine);
  const c: Contexte = { db, v, rng, maintenant };
  const zone = v.troncons.features.filter((t) => t.properties.zone_demo && dansEmprise(t.geometry.coordinates[0] as Position, v.ville.zone_demo));
  const rues = zone.length > 50 ? zone : v.troncons.features;
  let n = 0;

  // 1. Incidents ordinaires, sur 6 mois.
  for (let k = 0; k < 280; k++) {
    const cat = rng.pondere(poidsCategories) as CodeCategorie;
    const t = rng.choix(rues);
    const pos = pointSurTroncon(rng, t);
    const age = rng.entier(1, 180);
    const d0 = maintenant - age * JOUR + rng.entier(7, 19) * 3600_000;
    const base = infoCategorie(cat)!.graviteBase;
    const gravite = Math.max(1, Math.min(4, base + rng.pondere([[-1, 2], [0, 6], [1, 2]] as const)));
    const confiance = rng.nombre() < 0.1 ? 0.4 + rng.nombre() * 0.15 : 0.7 + rng.nombre() * 0.25;
    let inc = await signaler(c, cat, pos, d0, rng.choix(textes[cat]), gravite, confiance);
    n++;
    // Doublons : d'autres habitants signalent le même problème dans les jours qui suivent.
    if (rng.nombre() < 0.25) {
      const autres = rng.entier(1, 6);
      for (let j = 0; j < autres; j++) {
        const dj = d0 + rng.entier(1, Math.max(1, Math.min(age - 1, 10))) * JOUR * 0.9;
        if (dj >= maintenant) break;
        inc = await signaler(c, cat, [pos[0] + (rng.nombre() - 0.5) * 0.0002, pos[1] + (rng.nombre() - 0.5) * 0.00015], dj, rng.choix(textes[cat]), gravite, confiance);
      }
    }
    if (inc.statut === "a_verifier") continue;
    if (age > 20 && rng.nombre() < 0.72) await resoudre(c, inc, d0 + rng.entier(1, 15) * JOUR);
    else if (rng.nombre() < 0.25) await majIncident(c, inc, { statut: "pris_en_charge" }, "pris_en_charge", "agent", Math.min(maintenant - 3600_000, d0 + rng.entier(1, 4) * JOUR));
    else if (age > 14 && rng.nombre() < 0.65) {
      // Un agent est repassé récemment et l'a vu : confirmé. Les autres restent « à revérifier » (plus de 14 jours sans nouvelle).
      const dp = maintenant - rng.entier(1, 12) * JOUR;
      await majIncident(c, inc, { derniereConfirmation: new Date(dp).toISOString() }, "passage_oui", "agent", dp);
    }
  }

  // 2. Trois lieux à pannes répétées : au moins 3 réparations du même type en 6 mois, à moins de 50 m.
  const tronconsLongs = rues.filter((t) => t.properties.longueur_m > 60 && ["residential", "tertiary", "secondary", "unclassified"].includes(t.properties.categorie_voie));
  for (let k = 0; k < 3; k++) {
    const t = tronconsLongs[(k * 97 + 13) % tronconsLongs.length];
    const pos = pointSurTroncon(rng, t);
    const fois = 3 + (k === 0 ? 1 : 0);
    for (let j = 0; j < fois; j++) {
      const d0 = maintenant - (170 - j * 42 - k * 5) * JOUR;
      const inc = await signaler(c, "voirie", [pos[0] + (rng.nombre() - 0.5) * 0.0002, pos[1] + (rng.nombre() - 0.5) * 0.0002], d0, "Trou dans la chaussée, encore", 3, 0.9);
      await resoudre(c, inc, d0 + rng.entier(3, 8) * JOUR);
      n++;
    }
  }

  // 3. Trois incidents qui s'aggravent (au moins 3 observations, gravité qui monte).
  for (let k = 0; k < 3; k++) {
    const t = tronconsLongs[(k * 53 + 211) % tronconsLongs.length];
    const pos = pointSurTroncon(rng, t);
    const d0 = maintenant - (20 + k * 3) * JOUR;
    let inc = await signaler(c, "voirie", pos, d0, "Fissure qui s'élargit", 2, 0.85);
    for (const [jours, g] of [[7, 2], [13, 3], [18, 3]] as const) {
      const d = d0 + jours * JOUR;
      inc = await majIncident(c, inc, { gravite: g, derniereConfirmation: new Date(d).toISOString(), nbSignalements: inc.nbSignalements + 1 }, g > inc.gravite ? "aggrave" : "confirme", "habitant", d);
    }
    n++;
  }

  // 4. Deux dangers immédiats (gravité 5), récents.
  const dangers: [CodeCategorie, string][] = [["eau_reseaux", "Plaque d'égout ouverte sur le trottoir"], ["espaces_verts", "Grosse branche tombée sur la chaussée"]];
  for (const [k, [cat, texte]] of dangers.entries()) {
    const t = rng.choix(rues);
    await signaler(c, cat, pointSurTroncon(rng, t), maintenant - (3 + k * 5) * 3600_000, texte, 5, 0.9);
    n++;
  }

  // 5. Énergie : éclairage allumé pour rien. Aucun lieu nommé.
  const casEnergie: { texte: string; energie: { type: string; puissance_cle: string; heures_par_jour: number } }[] = [
    { texte: "Lampadaire allumé en plein jour", energie: { type: "lampadaire_jour", puissance_cle: "lampadaireW", heures_par_jour: 10 } },
    { texte: "Lampadaires allumés en plein jour", energie: { type: "lampadaire_jour", puissance_cle: "lampadaireW", heures_par_jour: 10 } },
    { texte: "Salle de sport éclairée alors qu'elle est vide", energie: { type: "equipement_vide", puissance_cle: "gymnaseEclairageW", heures_par_jour: 4 } },
    { texte: "Vitrine éclairée toute la nuit", energie: { type: "vitrine_nuit", puissance_cle: "vitrineW", heures_par_jour: 8 } },
  ];
  for (const [k, cas] of casEnergie.entries()) {
    const t = rng.choix(rues);
    const inc = await signaler(c, "eclairage", pointSurTroncon(rng, t), maintenant - (2 + k * 4) * JOUR, cas.texte, 1, 0.8);
    await c.db.update(schema.incidents).set({ energie: cas.energie, equipementId: null }).where(eq(schema.incidents.id, inc.id));
    n++;
  }
  return n;
}

/** Supprime les données synthétiques (et ce qui en dépend), sans toucher aux signalements « terrain » sauf demande explicite. */
export async function viderDemo(db: Base, aussiTerrain = false) {
  const origines = aussiTerrain ? ["synthetique", "terrain", "capteur", "dansmarue"] : ["synthetique", "capteur"];
  let ids = (await db.select({ id: schema.incidents.id }).from(schema.incidents).where(inArray(schema.incidents.origine, origines))).map((x) => x.id);
  if (!aussiTerrain && ids.length) {
    // Un incident synthétique qui a reçu un vrai signalement est gardé et passe en origine « terrain ».
    const gardes = new Set(
      (await db.select({ id: schema.signalements.incidentId }).from(schema.signalements).where(and(eq(schema.signalements.origine, "terrain"), inArray(schema.signalements.incidentId, ids)))).map((x) => x.id!),
    );
    if (gardes.size) await db.update(schema.incidents).set({ origine: "terrain" }).where(inArray(schema.incidents.id, [...gardes]));
    ids = ids.filter((id) => !gardes.has(id));
  }
  const sigs = await db.select({ id: schema.signalements.id, photo: schema.signalements.photoId }).from(schema.signalements).where(inArray(schema.signalements.origine, origines));
  if (ids.length) {
    await db.delete(schema.evenements).where(inArray(schema.evenements.incidentId, ids));
    await db.delete(schema.passages).where(inArray(schema.passages.incidentId, ids));
    await db.delete(schema.incidents).where(inArray(schema.incidents.id, ids));
  }
  if (sigs.length) {
    const sigIds = sigs.map((s) => s.id);
    const codes = (await db.select({ code: schema.suivis.code }).from(schema.suivis).where(inArray(schema.suivis.signalementId, sigIds))).map((s) => s.code);
    if (codes.length) await db.delete(schema.notifications).where(inArray(schema.notifications.suiviCode, codes));
    await db.delete(schema.suivis).where(inArray(schema.suivis.signalementId, sigIds));
    await db.delete(schema.signalements).where(inArray(schema.signalements.id, sigIds));
  }
  // Tournées, décisions et sessions capteur de démonstration : recréées à la demande.
  await db.delete(schema.tournees);
  await db.delete(schema.decisions);
  await db.delete(schema.chocs);
  await db.delete(schema.sessionsCapteur);
  return { incidents: ids.length, signalements: sigs.length };
}

export async function nombreIncidents(db: Base) {
  const r = await db.select({ n: sql<number>`count(*)::int` }).from(schema.incidents);
  return r[0]?.n ?? 0;
}

