// Données de démonstration (section 10) : cinq incidents ouverts et une rue rebouchée quatre fois, posés sur de vraies rues,
// situations fictives. Tout porte origine « synthetique ». Graine fixe : mêmes données à chaque chargement.
// On n'accuse personne : aucun nom de commerce, d'école ou d'équipement dans les textes.
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { schema, type Base } from "./db";
import { generateur, type Generateur } from "../domaine/alea";
import type { CodeCategorie } from "../domaine/categories";
import { distanceM, pointSurLigne, dansEmprise, type Position } from "../domaine/geo";
import { journaliser, nouvelId, rattacherSignalement } from "../serveur/incidents";
import type { VilleChargee } from "../serveur/ville";

export const GRAINE_DEMO = 20270113;
const JOUR = 86_400_000;

/** Les cinq incidents fictifs, tous ouverts (retours V2 : « n'en garder que 5 en tout »). */
const incidentsDemo: { categorie: CodeCategorie; texte: string; gravite: number; ageJours: number; signalements: number }[] = [
  { categorie: "voirie", texte: "Nid-de-poule", gravite: 3, ageJours: 3, signalements: 4 },
  { categorie: "espaces_verts", texte: "Grosse branche tombée", gravite: 4, ageJours: 0.2, signalements: 2 },
  { categorie: "eau_reseaux", texte: "Petite fuite d'eau", gravite: 2, ageJours: 6, signalements: 1 },
  // Plus de 14 jours sans nouvelle : il apparaît dans le filtre « À vérifier ».
  { categorie: "voirie", texte: "Trottoir défoncé", gravite: 3, ageJours: 20, signalements: 2 },
  { categorie: "mobilier", texte: "Banc cassé", gravite: 2, ageJours: 1, signalements: 1 },
];
/** Une rue fictivement rebouchée quatre fois : elle nourrit « À refaire ». Jours écoulés depuis chaque réparation. */
const rebouchages = [150, 110, 65, 25];
/** Assez loin les uns des autres pour rester lisibles sur la carte, assez près pour une tournée courte. */
const ECART_MIN_M = 250;

function pointSurTroncon(rng: Generateur, t: VilleChargee["troncons"]["features"][number]): Position {
  const p = pointSurLigne(t.geometry.coordinates as Position[], 0.15 + 0.7 * rng.nombre());
  // Petit décalage (quelques mètres) : un signalement n'est jamais pile sur l'axe.
  return [p[0] + (rng.nombre() - 0.5) * 0.00004, p[1] + (rng.nombre() - 0.5) * 0.00003];
}

interface Contexte {
  db: Base;
  v: VilleChargee;
  rng: Generateur;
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

export async function chargerDemo(db: Base, v: VilleChargee, graine = GRAINE_DEMO, maintenant = Date.now()) {
  const c: Contexte = { db, v, rng: generateur(graine) };
  const zone = v.troncons.features.filter((t) => t.properties.zone_demo && dansEmprise(t.geometry.coordinates[0] as Position, v.ville.zone_demo));
  // Des rues qui ont un nom et une vraie longueur : le point tombe sur la chaussée, pas dans un passage.
  const rues = (zone.length > 50 ? zone : v.troncons.features).filter((t) => t.properties.nom && t.properties.longueur_m > 60);
  const poses: Position[] = [];
  for (const d of incidentsDemo) {
    let position = pointSurTroncon(c.rng, c.rng.choix(rues));
    for (let essai = 0; essai < 200 && poses.some((p) => distanceM(p, position) < ECART_MIN_M); essai++) position = pointSurTroncon(c.rng, c.rng.choix(rues));
    poses.push(position);
    const debut = maintenant - d.ageJours * JOUR;
    for (let k = 0; k < d.signalements; k++) await signaler(c, d.categorie, position, debut + k * 60_000, d.texte, d.gravite);
  }
  let rue = pointSurTroncon(c.rng, c.rng.choix(rues));
  for (let essai = 0; essai < 200 && poses.some((p) => distanceM(p, rue) < ECART_MIN_M); essai++) rue = pointSurTroncon(c.rng, c.rng.choix(rues));
  for (const jours of rebouchages) {
    const inc = await signaler(c, "voirie", rue, maintenant - (jours + 4) * JOUR, "Nid-de-poule", 3);
    const resoluLe = new Date(maintenant - jours * JOUR).toISOString();
    await db.update(schema.incidents).set({ statut: "resolu", resoluLe, majLe: resoluLe }).where(eq(schema.incidents.id, inc.id));
    await journaliser(db, { ...inc, statut: "resolu" }, "repare", "agent", { note: "donnée de démonstration" }, resoluLe);
  }
  return incidentsDemo.length;
}

/** Supprime les données synthétiques (et ce qui en dépend), sans toucher aux signalements « terrain » sauf demande explicite. */
export async function viderDemo(db: Base, aussiTerrain = false) {
  const origines = aussiTerrain ? ["synthetique", "terrain", "import", "capteur"] : ["synthetique", "capteur"];
  let ids = (await db.select({ id: schema.incidents.id }).from(schema.incidents).where(inArray(schema.incidents.origine, origines))).map((x) => x.id);
  if (!aussiTerrain && ids.length) {
    // Un incident synthétique qui a reçu un vrai signalement est gardé et passe en origine « terrain ».
    const gardes = new Set(
      (await db.select({ id: schema.signalements.incidentId }).from(schema.signalements).where(and(inArray(schema.signalements.origine, ["terrain", "import"]), inArray(schema.signalements.incidentId, ids)))).map((x) => x.id!),
    );
    if (gardes.size) await db.update(schema.incidents).set({ origine: "terrain" }).where(inArray(schema.incidents.id, [...gardes]));
    ids = ids.filter((id) => !gardes.has(id));
  }
  const sigs = await db.select({ id: schema.signalements.id, photo: schema.signalements.photoId }).from(schema.signalements).where(inArray(schema.signalements.origine, origines));
  const reparations = ids.length ? await db.select({ photo: schema.incidents.photoReparationId }).from(schema.incidents).where(inArray(schema.incidents.id, ids)) : [];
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
  // Une photo part avec son signalement, sauf si un incident gardé la montre encore.
  const photos = [...sigs, ...reparations].map((x) => x.photo).filter((x) => x !== null);
  if (photos.length) {
    const i = schema.incidents;
    const gardees = (await db.select({ a: i.photoId, b: i.photoReparationId }).from(i).where(or(inArray(i.photoId, photos), inArray(i.photoReparationId, photos)))).flatMap((x) => [x.a, x.b]);
    const aEffacer = photos.filter((p) => !gardees.includes(p));
    if (aEffacer.length) await db.delete(schema.photos).where(inArray(schema.photos.id, aEffacer));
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

