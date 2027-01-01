// Chaîne de traitement d'un signalement et cycle de vie d'un incident (sections 9 et 10).
import { randomUUID, randomBytes } from "node:crypto";
import { and, eq, inArray, notInArray } from "drizzle-orm";
import { base, enTransaction, schema, verrouillerVille, type Base } from "../donnees/db";
import { appliquerMotsSecurite, categorie as infoCategorie, relevePolice } from "../domaine/categories";
import { trouverDoublon, dejaSignaleRecemment, lieuSensibleLePlusProche, phraseLieu } from "../domaine/regles-signalement";
import { calculerScore, compterSignalements } from "../domaine/score";
import { router } from "../domaine/routage";
import { transitionAutorisee, type Statut } from "../domaine/statuts";
import { distanceM, type Position } from "../domaine/geo";
import { joursEntre } from "../domaine/jumeau";
import { reglagesSignalement } from "../config/reglages";
import { analyserPhoto, type ResultatAnalyse } from "../ia/analyse";
import { reserverAnalyse } from "./limite-ia";
import { ville, type VilleChargee } from "./ville";
import { ErreurApi } from "./erreurs";

export type Incident = typeof schema.incidents.$inferSelect;
export type Auteur = "habitant" | "agent" | "mairie" | "ia" | "capteur" | "systeme";

export const CATEGORIE_A_CLASSER = "a_classer";

export function nouvelId() {
  return randomUUID();
}

export function codeSuivi() {
  // 8 caractères lisibles, sans 0/O ni 1/l.
  const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  return [...randomBytes(8)].map((b) => alphabet[b % alphabet.length]).join("");
}

export async function journaliser(db: Base, inc: Pick<Incident, "id" | "statut" | "gravite" | "nbSignalements">, type: string, auteur: Auteur, details?: unknown, date?: string) {
  await db.insert(schema.evenements).values({
    incidentId: inc.id,
    type,
    statut: inc.statut,
    gravite: inc.gravite,
    nbSignalements: inc.nbSignalements,
    auteur,
    details: details ?? null,
    ...(date ? { date } : {}),
  });
}

async function notifierSuivis(db: Base, incidentId: string, texte: string) {
  const liste = await db.select({ code: schema.suivis.code }).from(schema.suivis).where(eq(schema.suivis.incidentId, incidentId));
  if (liste.length) await db.insert(schema.notifications).values(liste.map((s) => ({ suiviCode: s.code, texte })));
}

/** Score recalculé à la lecture : l'ancienneté change chaque jour. */
export function scoreIncident(i: Incident, maintenant = new Date()) {
  return calculerScore({
    gravite: i.gravite,
    nbSignalements: i.nbSignalements,
    distanceLieuSensibleM: i.lieuSensibleDistanceM,
    nomLieuSensible: i.lieuSensibleNom,
    joursDepuisSignalement: Math.max(0, joursEntre(i.creeLe, maintenant)),
  });
}

/** Équipements auxquels un incident de chaque catégorie peut se rattacher (un lampadaire pour l'éclairage…). */
const EQUIPEMENTS_PAR_CATEGORIE: Record<string, string[]> = {
  eclairage: ["lampadaire", "gymnase", "piscine"],
  mobilier: ["arret_bus"],
  dechets: ["ecole", "gymnase", "arret_bus"],
  tags: ["ecole", "gymnase", "mairie"],
};

/** Rattachements géographiques : tronçon, équipement proche si le type s'y prête, lieu sensible. */
export function rattacher(v: VilleChargee, categorie: string, pos: Position) {
  const t = v.graphe.tronconProche(pos);
  const troncon = t ? v.graphe.troncons[t.index] : null;
  const tronconFeature = troncon ? v.tronconsParId.get(troncon.id) : undefined;
  let equipementId: string | null = null;
  let dMin: number = reglagesSignalement.rattachementEquipementM;
  for (const e of [...v.equipements.features, ...v.arrets.features]) {
    if (!(EQUIPEMENTS_PAR_CATEGORIE[categorie] ?? []).includes(e.properties.type)) continue;
    const d = distanceM(pos, e.geometry.coordinates as Position);
    if (d < dMin) {
      dMin = d;
      equipementId = e.properties.id;
    }
  }
  const lieu = lieuSensibleLePlusProche(pos, v.lieuxSensibles);
  return {
    tronconId: troncon?.id ?? null,
    voieDepartementale: tronconFeature?.properties.voie_departementale ?? false,
    nomRue: tronconFeature?.properties.nom ?? null,
    equipementId,
    lieuSensibleNom: lieu ? phraseLieu[lieu.lieu.type] ?? "un lieu sensible" : null,
    lieuSensibleDistanceM: lieu ? Math.round(lieu.distanceM) : null,
  };
}

export interface EntreeSignalement {
  envoiId?: string | null; // choisi par le téléphone : le même envoi reçu deux fois ne compte qu'une fois
  photoBase64: string | null;
  mime: string | null;
  exempleId: string | null;
  texte: string;
  position: Position;
  sourcePosition: "navigateur" | "exif" | "manuelle";
  navigateurId: string;
  contact: string | null;
  floutageOk: boolean;
  origine?: "terrain" | "synthetique";
}

export type ReponseHabitant =
  | { etat: "police"; message: string }
  | { etat: "deja_signale"; message: string }
  | {
      etat: "enregistre";
      signalementId: string;
      suiviCode: string;
      categorie: string | null;
      libelle: string | null;
      analyseSimulee: boolean;
      message: string;
      transmisA: string | null;
    };

/** Réponse déjà donnée à cet envoi (réseau coupé avant qu'elle arrive), pour le même navigateur seulement. */
async function reponseDejaDonnee(db: Base, envoiId: string, navigateurId: string): Promise<ReponseHabitant | "pris_par_un_autre" | null> {
  const sig = (await db.select().from(schema.signalements).where(eq(schema.signalements.id, envoiId)))[0];
  if (!sig) return null;
  if (sig.navigateurId !== navigateurId || !sig.suiviCode) return "pris_par_un_autre";
  const inc = sig.incidentId ? (await db.select().from(schema.incidents).where(eq(schema.incidents.id, sig.incidentId)))[0] : null;
  return reponseEnregistre(sig.id, sig.suiviCode, (sig.reponseIa ?? {}) as Partial<ResultatAnalyse>, inc ?? null);
}

function reponseEnregistre(signalementId: string, suiviCode: string, analyse: Partial<ResultatAnalyse>, inc: Incident | null): ReponseHabitant {
  const commun = { etat: "enregistre" as const, signalementId, suiviCode, analyseSimulee: analyse.simulee ?? true };
  if (!analyse.valide) return { ...commun, categorie: null, libelle: null, message: "Merci, votre signalement est enregistré. Il sera vérifié par un agent.", transmisA: null };
  const code = analyse.categorie ?? null;
  return { ...commun, categorie: code, libelle: (code && infoCategorie(code)?.libelle) || null, message: "Merci, votre signalement est enregistré.", transmisA: inc?.horsMairie ? inc.organismeNom : null };
}

/** Réception d'un signalement d'habitant. La réponse ne contient JAMAIS gravité, score ni données d'autres personnes. */
export async function recevoirSignalement(e: EntreeSignalement): Promise<ReponseHabitant> {
  const db = await base();
  const v = await ville();
  if (relevePolice(e.texte)) {
    await db.insert(schema.signalements).values({
      id: nouvelId(), ville: v.slug, texte: e.texte, lon: e.position[0], lat: e.position[1], sourcePosition: e.sourcePosition,
      navigateurId: e.navigateurId, origine: e.origine ?? "terrain", traitement: "police",
    });
    return { etat: "police", message: "Cette plateforme ne traite pas ce type de demande." };
  }

  const connue = e.envoiId ? await reponseDejaDonnee(db, e.envoiId, e.navigateurId) : null;
  if (connue && connue !== "pris_par_un_autre") return connue;

  // L'IA peut prendre plusieurs secondes : elle passe avant la transaction, pour ne faire attendre personne.
  const analyse = await analyserPhoto({ photoBase64: e.photoBase64, mime: e.mime, texte: e.texte, exempleId: e.exempleId, floutageOk: e.floutageOk }, reserverAnalyse);
  return enTransaction(db, async (tx) => {
    await verrouillerVille(tx, v.slug);
    return enregistrerSignalement(tx, v, e, analyse);
  });
}

async function enregistrerSignalement(db: Base, v: VilleChargee, e: EntreeSignalement, analyse: ResultatAnalyse): Promise<ReponseHabitant> {
  // Le même envoi a pu arriver pendant l'analyse de la photo.
  const connue = e.envoiId ? await reponseDejaDonnee(db, e.envoiId, e.navigateurId) : null;
  if (connue && connue !== "pris_par_un_autre") return connue;
  const signalementId = e.envoiId && !connue ? e.envoiId : nouvelId();
  const categorieIa = analyse.valide ? analyse.categorie : null;

  // 24 h : même navigateur, même incident probable → pas de nouveau compte, et la photo n'est pas gardée.
  if (categorieIa) {
    const doublon = await doublonPour(db, v.slug, categorieIa, e.position);
    if (doublon && (await dejaSignalePar(db, doublon.id, e.navigateurId))) {
      return { etat: "deja_signale", message: "Vous avez déjà signalé ce problème aujourd'hui. Vous pourrez le refaire demain." };
    }
  }

  const photoId = e.photoBase64 && e.mime ? nouvelId() : null;
  if (photoId)
    await db.insert(schema.photos).values({ id: photoId, mime: e.mime!, donnees: e.photoBase64!, taille: Math.round((e.photoBase64!.length * 3) / 4), restreinte: !analyse.valide });

  const suiviCode = codeSuivi();
  await db.insert(schema.signalements).values({
    id: signalementId, ville: v.slug, photoId, texte: e.texte, lon: e.position[0], lat: e.position[1], sourcePosition: e.sourcePosition,
    navigateurId: e.navigateurId, categorieIa, reponseIa: analyse, origine: e.origine ?? "terrain",
    traitement: analyse.valide ? (analyse.confiance < reglagesSignalement.seuilConfiance ? "a_verifier" : "enregistre") : "rejete", suiviCode,
  });
  await db.insert(schema.suivis).values({ code: suiviCode, signalementId, contact: e.contact });

  // Photo hors sujet ou choquante : dossier à part, accès restreint, pas d'incident sur le jumeau.
  const inc = analyse.valide ? await rattacherSignalement(db, v, signalementId, categorieIa ?? CATEGORIE_A_CLASSER, analyse) : null;
  return reponseEnregistre(signalementId, suiviCode, analyse, inc);
}

async function doublonPour(db: Base, slug: string, categorie: string, pos: Position) {
  // Incidents ouverts de la même catégorie, puis distance exacte dans trouverDoublon (rayon des réglages).
  const proches = await db
    .select()
    .from(schema.incidents)
    .where(and(eq(schema.incidents.ville, slug), eq(schema.incidents.categorie, categorie), notInArray(schema.incidents.statut, ["resolu", "rejete"])));
  return trouverDoublon(categorie, pos, proches.map((i) => ({ ...i, position: [i.lon, i.lat] as Position })));
}

async function dejaSignalePar(db: Base, incidentId: string, navigateurId: string) {
  const s = await db
    .select({ creeLe: schema.signalements.creeLe })
    .from(schema.signalements)
    .where(and(eq(schema.signalements.incidentId, incidentId), eq(schema.signalements.navigateurId, navigateurId)));
  return dejaSignaleRecemment(s.map((x) => new Date(x.creeLe)), new Date());
}

/** Étapes 7 à 9 : doublon, routage, score, rattachement, apparition dans le jumeau. */
export async function rattacherSignalement(db: Base, v: VilleChargee, signalementId: string, categorie: string, analyse: Pick<ResultatAnalyse, "gravite" | "confiance" | "description" | "raison_gravite" | "simulee">, dateIso?: string): Promise<Incident> {
  const sig = (await db.select().from(schema.signalements).where(eq(schema.signalements.id, signalementId)))[0];
  const pos: Position = [sig.lon, sig.lat];
  const texte = sig.texte ?? "";
  const info = infoCategorie(categorie);
  const { gravite, mots } = appliquerMotsSecurite(analyse.gravite ?? info?.graviteBase ?? 2, texte);
  const doublon = categorie === CATEGORIE_A_CLASSER ? null : await doublonPour(db, v.slug, categorie, pos);
  const maintenant = dateIso ?? new Date().toISOString();

  if (doublon) {
    await db.update(schema.signalements).set({ incidentId: doublon.id }).where(eq(schema.signalements.id, signalementId));
    await db.update(schema.suivis).set({ incidentId: doublon.id }).where(eq(schema.suivis.signalementId, signalementId));
    const navs = await db.select({ n: schema.signalements.navigateurId }).from(schema.signalements).where(eq(schema.signalements.incidentId, doublon.id));
    const nb = compterSignalements(navs.map((x) => x.n));
    const nouvelleGravite = Math.max(doublon.gravite, gravite);
    const maj = { ...doublon, nbSignalements: nb, gravite: nouvelleGravite, derniereConfirmation: maintenant, majLe: maintenant };
    maj.score = scoreIncident(maj).score;
    maj.explication = scoreIncident(maj).explication;
    await db.update(schema.incidents).set({ nbSignalements: nb, gravite: nouvelleGravite, derniereConfirmation: maintenant, majLe: maintenant, score: maj.score, explication: maj.explication }).where(eq(schema.incidents.id, doublon.id));
    await journaliser(db, maj, nouvelleGravite > doublon.gravite ? "aggrave" : "confirme", "habitant", { signalementId }, dateIso);
    return maj;
  }

  const r = rattacher(v, categorie, pos);
  const routage = router(v.organismes, { categorie, voie_departementale: r.voieDepartementale, texte });
  let statut: Statut = "nouveau";
  if (analyse.confiance < reglagesSignalement.seuilConfiance || categorie === CATEGORIE_A_CLASSER) statut = "a_verifier";
  if (routage.horsMairie && statut === "nouveau") statut = "transmis";
  const inc: Incident = {
    id: nouvelId(),
    ville: v.slug,
    categorie,
    titre: null,
    description: analyse.description || info?.libelle || "Incident à classer",
    gravite,
    raisonGravite: mots.length ? `${analyse.raison_gravite} Mots de sécurité : ${mots.join(", ")}.` : analyse.raison_gravite,
    confiance: analyse.confiance,
    nbSignalements: 1,
    score: 0,
    explication: "",
    organismeId: routage.organismeId,
    organismeNom: routage.organismeNom,
    organismeAConfirmer: routage.aConfirmer,
    horsMairie: routage.horsMairie,
    tronconId: r.tronconId,
    equipementId: r.equipementId,
    lieuSensibleNom: r.lieuSensibleNom,
    lieuSensibleDistanceM: r.lieuSensibleDistanceM,
    statut,
    lon: pos[0],
    lat: pos[1],
    origine: sig.origine,
    analyseSimulee: analyse.simulee,
    photoId: sig.photoId,
    photoReparationId: null,
    derniereConfirmation: maintenant,
    creeLe: maintenant,
    majLe: maintenant,
    resoluLe: null,
    energie: null,
  };
  const sc = scoreIncident(inc, new Date(maintenant));
  inc.score = sc.score;
  inc.explication = sc.explication;
  await db.insert(schema.incidents).values(inc);
  await db.update(schema.signalements).set({ incidentId: inc.id }).where(eq(schema.signalements.id, signalementId));
  await db.update(schema.suivis).set({ incidentId: inc.id }).where(eq(schema.suivis.signalementId, signalementId));
  await journaliser(db, inc, "signale", "habitant", { signalementId }, dateIso);
  if (gravite >= 5) await journaliser(db, inc, "alerte_astreinte", "systeme", { message: "Alerte immédiate envoyée à l'astreinte (simulée)." }, dateIso);
  if (statut === "transmis") await notifierSuivis(db, inc.id, `Transmis à ${routage.organismeNom}. (Démonstration : aucun message réel n'a été envoyé.)`);
  return inc;
}

/** L'habitant confirme ou corrige le type. S'il corrige, on refait les étapes 7 à 9. La réponse d'origine de l'IA est gardée. */
export async function confirmerType(signalementId: string, navigateurId: string, categorie: string): Promise<Confirmation> {
  const v = await ville();
  return enTransaction(await base(), async (tx) => {
    await verrouillerVille(tx, v.slug);
    return appliquerConfirmation(tx, v, signalementId, navigateurId, categorie);
  });
}

type Confirmation = { ok: true; transmisA: string | null } | { ok: false; message: string };

async function appliquerConfirmation(db: Base, v: VilleChargee, signalementId: string, navigateurId: string, categorie: string): Promise<Confirmation> {
  const sig = (await db.select().from(schema.signalements).where(eq(schema.signalements.id, signalementId)))[0];
  if (!sig || sig.navigateurId !== navigateurId) throw new ErreurApi(404, "Signalement introuvable.");
  await db.update(schema.signalements).set({ categorieConfirmee: categorie }).where(eq(schema.signalements.id, signalementId));
  const ancien = sig.incidentId ? (await db.select().from(schema.incidents).where(eq(schema.incidents.id, sig.incidentId)))[0] : null;
  if (ancien && ancien.categorie === categorie) {
    // Confirmé par l'habitant : la confiance remonte au seuil si elle était basse.
    if (ancien.statut === "a_verifier" && ancien.confiance < reglagesSignalement.seuilConfiance && ancien.nbSignalements === 1) {
      await db.update(schema.incidents).set({ confiance: reglagesSignalement.seuilConfiance, statut: ancien.horsMairie ? "transmis" : "nouveau", majLe: new Date().toISOString() }).where(eq(schema.incidents.id, ancien.id));
    }
    return { ok: true, transmisA: ancien.horsMairie ? ancien.organismeNom : null };
  }
  // Les services s'en occupent déjà : l'habitant ne défait pas leur décision.
  if (ancien && !["nouveau", "a_verifier", "transmis"].includes(ancien.statut))
    return { ok: false, message: "Les services s'occupent déjà de ce problème : le type ne peut plus être changé." };
  // Le navigateur a-t-il déjà signalé l'incident visé dans les 24 h ?
  const cible = await doublonPour(db, v.slug, categorie, [sig.lon, sig.lat]);
  if (cible && cible.id !== ancien?.id && (await dejaSignalePar(db, cible.id, navigateurId)))
    return { ok: false, message: "Vous avez déjà signalé ce problème aujourd'hui. Vous pourrez le refaire demain." };

  if (ancien) await detacher(db, ancien, signalementId);
  const reponse = (sig.reponseIa ?? {}) as Partial<ResultatAnalyse>;
  const info = infoCategorie(categorie);
  const inc = await rattacherSignalement(db, v, signalementId, categorie, {
    gravite: info?.graviteBase ?? 2,
    confiance: reglagesSignalement.seuilConfiance, // le type vient de l'habitant : ni sûr, ni douteux
    description: info?.libelle ?? "Incident",
    raison_gravite: "Type corrigé par l'habitant : gravité de base de la catégorie.",
    simulee: reponse.simulee ?? true,
  });
  return { ok: true, transmisA: inc.horsMairie ? inc.organismeNom : null };
}

/** Retire un signalement d'un incident (correction de type). Un incident vidé passe en « rejeté », rien n'est supprimé. */
async function detacher(db: Base, inc: Incident, signalementId: string) {
  await db.update(schema.signalements).set({ incidentId: null }).where(eq(schema.signalements.id, signalementId));
  const navs = await db.select({ n: schema.signalements.navigateurId }).from(schema.signalements).where(eq(schema.signalements.incidentId, inc.id));
  if (navs.length === 0) {
    const maj = { ...inc, statut: "rejete" as const };
    await db.update(schema.incidents).set({ statut: "rejete", majLe: new Date().toISOString() }).where(eq(schema.incidents.id, inc.id));
    await journaliser(db, maj, "type_corrige", "habitant", { signalementId });
  } else {
    const nb = compterSignalements(navs.map((x) => x.n));
    await db.update(schema.incidents).set({ nbSignalements: nb, majLe: new Date().toISOString() }).where(eq(schema.incidents.id, inc.id));
  }
}

export const libellesNotification: Partial<Record<Statut, string>> = {
  planifie: "Une intervention est prévue.",
  pris_en_charge: "Votre signalement est pris en charge par les services.",
  resolu: "C'est réparé. Merci pour votre signalement !",
};

/** L'incident, réservé jusqu'à la fin de la transaction : deux gestes simultanés passent l'un après l'autre. */
export async function incidentVerrouille(tx: Base, id: string): Promise<Incident> {
  const inc = (await tx.select().from(schema.incidents).where(eq(schema.incidents.id, id)).for("update"))[0];
  if (!inc) throw new ErreurApi(404, "Incident introuvable.");
  return inc;
}

/** Changement de statut par un agent ou la mairie, avec contrôle des transitions et journal. */
export async function changerStatut(incidentId: string, vers: Statut, auteur: Auteur, details?: Record<string, unknown>, tx?: Base): Promise<Incident> {
  if (!tx) return enTransaction(await base(), (t) => changerStatut(incidentId, vers, auteur, details, t));
  const db = tx;
  const inc = await incidentVerrouille(db, incidentId);
  if (!transitionAutorisee(inc.statut as Statut, vers)) throw new ErreurApi(409, `Passage de « ${inc.statut} » à « ${vers} » non autorisé.`);
  const texte = libellesNotification[vers];
  if (vers === inc.statut && !details?.photoReparationId) return inc; // déjà fait (double appui) : ni journal, ni message en double
  const maintenant = new Date().toISOString();
  const maj: Partial<Incident> = { statut: vers, majLe: maintenant };
  if (vers === "resolu") maj.resoluLe = maintenant;
  if (typeof details?.photoReparationId === "string") maj.photoReparationId = details.photoReparationId;
  await db.update(schema.incidents).set(maj).where(eq(schema.incidents.id, incidentId));
  const apres = { ...inc, ...maj };
  await journaliser(db, apres, vers === "resolu" ? "repare" : vers, auteur, details);
  if (texte && vers !== inc.statut) await notifierSuivis(db, incidentId, texte);
  return apres;
}

/** Correction de la catégorie ou de la gravité par un agent (la réponse de l'IA reste dans le signalement). */
export async function corrigerIncident(incidentId: string, champs: { categorie?: string; gravite?: number; description?: string }, auteur: Auteur, details?: Record<string, unknown>) {
  const v = await ville();
  return enTransaction(await base(), (tx) => appliquerCorrection(tx, v, incidentId, champs, auteur, details));
}

async function appliquerCorrection(db: Base, v: VilleChargee, incidentId: string, champs: { categorie?: string; gravite?: number; description?: string }, auteur: Auteur, details?: Record<string, unknown>) {
  const inc = await incidentVerrouille(db, incidentId);
  const donnes = Object.fromEntries(Object.entries(champs).filter(([, v]) => v !== undefined));
  const maj: Incident = { ...inc, ...donnes, majLe: new Date().toISOString() };
  if (champs.categorie && champs.categorie !== inc.categorie) {
    const r = rattacher(v, champs.categorie, [inc.lon, inc.lat]);
    const routage = router(v.organismes, { categorie: champs.categorie, voie_departementale: r.voieDepartementale });
    Object.assign(maj, { equipementId: r.equipementId, organismeId: routage.organismeId, organismeNom: routage.organismeNom, organismeAConfirmer: routage.aConfirmer, horsMairie: routage.horsMairie, description: champs.description ?? infoCategorie(champs.categorie)?.libelle ?? inc.description });
    if (inc.statut === "a_verifier") maj.statut = "nouveau";
  }
  const sc = scoreIncident(maj);
  maj.score = sc.score;
  maj.explication = sc.explication;
  const { id, ...reste } = maj;
  await db.update(schema.incidents).set(reste).where(eq(schema.incidents.id, id));
  await journaliser(db, maj, champs.gravite && champs.gravite > inc.gravite ? "aggrave" : "corrige", auteur, { avant: { categorie: inc.categorie, gravite: inc.gravite, description: inc.description }, apres: champs, ...details });
  return maj;
}

export async function incidentsOuverts(slug: string) {
  const db = await base();
  return db.select().from(schema.incidents).where(and(eq(schema.incidents.ville, slug), notInArray(schema.incidents.statut, ["resolu", "rejete"])));
}

export async function tousIncidents(slug: string) {
  const db = await base();
  return db.select().from(schema.incidents).where(eq(schema.incidents.ville, slug));
}

export async function evenementsDe(ids: string[]) {
  if (ids.length === 0) return [];
  const db = await base();
  return db.select().from(schema.evenements).where(inArray(schema.evenements.incidentId, ids)).orderBy(schema.evenements.date);
}


/** Un nid-de-poule repéré par un capteur, vu et confirmé par un agent : il devient un incident ordinaire. */
export async function confirmerCapteur(incidentId: string, auteur: Auteur) {
  return enTransaction(await base(), async (tx) => {
    const avant = await incidentVerrouille(tx, incidentId);
    if (avant.origine !== "capteur" || avant.statut !== "a_verifier") throw new ErreurApi(409, "Cet incident n'attend pas de confirmation.");
    const maintenant = new Date().toISOString();
    const maj = { statut: "nouveau", confiance: 0.8, derniereConfirmation: maintenant, majLe: maintenant };
    await tx.update(schema.incidents).set(maj).where(eq(schema.incidents.id, incidentId));
    const apres = { ...avant, ...maj };
    await journaliser(tx, apres, "confirme", auteur, { source: "capteur confirmé par un agent" });
    return apres;
  });
}

/** Journal complet de la ville, colonnes courtes : il nourrit le curseur de temps de la mairie. */
export async function evenementsVille(slug: string) {
  const db = await base();
  const e = schema.evenements;
  return db
    .select({ i: e.incidentId, t: e.type, d: e.date, s: e.statut, g: e.gravite, n: e.nbSignalements })
    .from(e)
    .innerJoin(schema.incidents, eq(schema.incidents.id, e.incidentId))
    .where(eq(schema.incidents.ville, slug))
    .orderBy(e.date);
}
