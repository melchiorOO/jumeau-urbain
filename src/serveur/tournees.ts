// Tournées : proposition par le code, modification et validation par un humain, trace de chaque décision.
import { desc, eq, inArray } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { construireTournee, recalculerTournee, type CandidatTournee, type EntreeTournee, type ResultatTournee } from "../domaine/tournee";
import { fraicheur, joursEntre } from "../domaine/jumeau";
import { reglagesTournee } from "../config/reglages";
import { ErreurApi } from "./erreurs";
import { incidentsOuverts, journaliser, libellesNotification, nouvelId, scoreIncident } from "./incidents";
import { ville } from "./ville";
import type { Position } from "../domaine/geo";

export interface DemandeTournee {
  equipe: string;
  heureDebut: string;
  dureeMin: number;
  categories: string[] | null; // service de l'équipe ; null : tous
  depot: Position | null;
}

const STATUTS_CANDIDATS = new Set(["nouveau", "a_verifier", "peut_etre_repare", "planifie"]);

export async function candidats(categories: string[] | null, maintenant = new Date()): Promise<CandidatTournee[]> {
  const v = await ville();
  const ouverts = await incidentsOuverts(v.slug);
  return ouverts
    .filter((i) => STATUTS_CANDIDATS.has(i.statut) && !i.horsMairie && i.categorie !== "a_classer")
    .filter((i) => !categories || categories.includes(i.categorie))
    .map((i) => {
      const f = fraicheur(i.derniereConfirmation, maintenant);
      const s = scoreIncident(i, maintenant);
      return {
        id: i.id,
        position: [i.lon, i.lat] as Position,
        categorie: i.categorie,
        gravite: i.gravite,
        score: s.score,
        explication: s.explication,
        aReverifier: f.aReverifier || i.statut === "peut_etre_repare",
        joursSansConfirmation: joursEntre(i.derniereConfirmation, maintenant),
      };
    });
}

export async function proposer(d: DemandeTournee) {
  const v = await ville();
  const entree: EntreeTournee = {
    depot: d.depot ?? v.ville.centre,
    heureDebut: d.heureDebut,
    dureeDisponibleMin: d.dureeMin,
    candidats: await candidats(d.categories),
  };
  const r = construireTournee(entree, v.graphe);
  const db = await base();
  const id = nouvelId();
  await db.insert(schema.tournees).values({ id, ville: v.slug, equipe: d.equipe, statut: "proposee", entree: { ...entree, demande: d }, proposition: r, actuelle: r });
  return { id, resultat: r, depot: entree.depot };
}

export async function lireTournee(id: string) {
  const db = await base();
  const t = (await db.select().from(schema.tournees).where(eq(schema.tournees.id, id)))[0];
  if (!t) throw new ErreurApi(404, "Tournée introuvable.");
  return t;
}

/** L'humain déplace, retire ou ajoute un arrêt : on recalcule distance et durée, on garde la trace. */
export async function modifier(id: string, ordreIds: string[], auteur: string) {
  const t = await lireTournee(id);
  if (t.statut === "refusee") throw new ErreurApi(409, "Cette tournée a été refusée.");
  const v = await ville(t.ville);
  const entree = t.entree as EntreeTournee;
  const actuelle = t.actuelle as ResultatTournee;
  const proposition = t.proposition as ResultatTournee;
  // Un arrêt ajouté à la main peut venir de n'importe quel incident ouvert.
  const manquants = ordreIds.filter((x) => !entree.candidats.some((c) => c.id === x));
  if (manquants.length) entree.candidats = [...entree.candidats, ...(await candidats(null)).filter((c) => manquants.includes(c.id))];
  const raisons: Record<string, string> = {};
  for (const a of [...proposition.arrets, ...actuelle.arrets]) raisons[a.incidentId] = a.raison;
  const r = recalculerTournee(entree, ordreIds, raisons, v.graphe);
  r.alertesAstreinte = proposition.alertesAstreinte;
  r.nonRetenus = proposition.nonRetenus.filter((n) => !ordreIds.includes(n.incidentId));
  const db = await base();
  await db.update(schema.tournees).set({ actuelle: r, entree }).where(eq(schema.tournees.id, id));
  await db.insert(schema.decisions).values({ objetType: "tournee", objetId: id, proposition: { ordre: proposition.arrets.map((a) => a.incidentId) }, choix: "modifie", raison: `Ordre choisi : ${ordreIds.length} arrêts`, auteur });
  return r;
}

export async function valider(id: string, auteur: string, raison: string | null) {
  const t = await lireTournee(id);
  const actuelle = t.actuelle as ResultatTournee;
  const proposition = t.proposition as ResultatTournee;
  const db = await base();
  const memeOrdre = JSON.stringify(actuelle.arrets.map((a) => a.incidentId)) === JSON.stringify(proposition.arrets.map((a) => a.incidentId));
  await db.update(schema.tournees).set({ statut: "validee" }).where(eq(schema.tournees.id, id));
  await db.insert(schema.decisions).values({ objetType: "tournee", objetId: id, proposition: { ordre: proposition.arrets.map((a) => a.incidentId) }, choix: memeOrdre ? "accepte" : "modifie", raison, auteur });
  // Les incidents de la tournée passent en « planifié » ; l'habitant qui suit est prévenu.
  const ids = actuelle.arrets.map((a) => a.incidentId);
  if (ids.length) {
    const incs = await db.select().from(schema.incidents).where(inArray(schema.incidents.id, ids));
    for (const i of incs) {
      if (!["nouveau", "a_verifier"].includes(i.statut)) continue;
      const maj = { ...i, statut: "planifie", majLe: new Date().toISOString() };
      await db.update(schema.incidents).set({ statut: "planifie", majLe: maj.majLe }).where(eq(schema.incidents.id, i.id));
      await journaliser(db, maj, "planifie", auteur === "mairie" ? "mairie" : "agent", { tournee: id });
      const codes = await db.select({ code: schema.suivis.code }).from(schema.suivis).where(eq(schema.suivis.incidentId, i.id));
      if (codes.length) await db.insert(schema.notifications).values(codes.map((c) => ({ suiviCode: c.code, texte: libellesNotification.planifie! })));
    }
  }
  return { ok: true };
}

export async function refuser(id: string, auteur: string, raison: string | null) {
  await lireTournee(id);
  const db = await base();
  await db.update(schema.tournees).set({ statut: "refusee" }).where(eq(schema.tournees.id, id));
  await db.insert(schema.decisions).values({ objetType: "tournee", objetId: id, choix: "refuse", raison, auteur });
}

export async function listeTournees() {
  const db = await base();
  return db.select().from(schema.tournees).orderBy(desc(schema.tournees.creeLe)).limit(20);
}

export async function tourneeDuJour(equipe?: string) {
  const db = await base();
  const toutes = await db.select().from(schema.tournees).where(eq(schema.tournees.statut, "validee")).orderBy(desc(schema.tournees.creeLe)).limit(10);
  return (equipe ? toutes.find((t) => t.equipe === equipe) : null) ?? toutes[0] ?? null;
}

export const DUREE_PAR_DEFAUT = reglagesTournee.dureeParDefautMin;
