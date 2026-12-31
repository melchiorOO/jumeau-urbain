// Tournées : proposition par le code, modification et validation par un humain, trace de chaque décision.
import { and, desc, eq, inArray, isNull, lte, ne, or } from "drizzle-orm";
import { base, enTransaction, schema, verrouillerVille, type Base } from "../donnees/db";
import { construireTournee, recalculerTournee, type CandidatTournee, type EntreeTournee, type ResultatTournee } from "../domaine/tournee";
import { fraicheur, joursEntre } from "../domaine/jumeau";
import { reglagesTournee } from "../config/reglages";
import { ErreurApi } from "./erreurs";
import { changerStatut, incidentsOuverts, nouvelId, scoreIncident, type Auteur } from "./incidents";
import { grapheAJour } from "./itineraires";
import { ville } from "./ville";
import { listeAgents } from "./agents";
import { lireReglagesTournees } from "./reglages-tournees";
import { dateIso } from "../domaine/emploi-du-temps";
import { estOuvert } from "../domaine/statuts";
import type { Position } from "../domaine/geo";
import type { Session } from "./session";

export interface DemandeTournee {
  equipe: string;
  agentId?: string | null; // l'agent qui se propose une tournée ; son nom devient celui de la tournée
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

/** Jour d'une tournée : celui prévu, sinon celui de sa création. */
export const jourDe = (t: { jour: string | null; creeLe: string }) => t.jour ?? dateIso(new Date(t.creeLe));

/** Incidents déjà confiés à une tournée validée, d'aujourd'hui ou à venir : on ne les donne pas à quelqu'un d'autre. */
export async function incidentsReserves(saufAgent?: string | null, tx?: Base): Promise<Set<string>> {
  const db = tx ?? (await base());
  const validees = await db.select().from(schema.tournees).where(eq(schema.tournees.statut, "validee"));
  const aujourdhui = dateIso(new Date());
  return new Set(validees.filter((t) => jourDe(t) >= aujourdhui && (!saufAgent || t.agentId !== saufAgent)).flatMap((t) => (t.actuelle as ResultatTournee).arrets.map((a) => a.incidentId)));
}

export async function proposer(d: DemandeTournee) {
  const v = await ville();
  const { depot, arretsMax } = await lireReglagesTournees();
  const reserves = await incidentsReserves(d.agentId);
  const agent = d.agentId ? (await listeAgents()).find((a) => a.id === d.agentId) : undefined;
  const liste = (await candidats(d.categories)).filter((c) => !reserves.has(c.id));
  const entree: EntreeTournee = {
    depot: d.depot ?? depot.position,
    heureDebut: d.heureDebut,
    dureeDisponibleMin: d.dureeMin,
    candidats: liste,
    arretsMax,
    // Peu d'incidents : inutile d'en écarter un parce qu'il fait un détour.
    sansLimiteDetour: liste.filter((c) => c.gravite < 5).length <= arretsMax,
  };
  const r = construireTournee(entree, await grapheAJour(v));
  const db = await base();
  const id = nouvelId();
  await db.insert(schema.tournees).values({ id, ville: v.slug, equipe: agent?.nom ?? d.equipe, statut: "proposee", entree: { ...entree, demande: d }, proposition: r, actuelle: r, agentId: agent?.id ?? null, jour: dateIso(new Date()) });
  return { id, resultat: r, depot: entree.depot };
}

/** Ce que les écrans reçoivent d'une tournée. */
export const vueTournee = (t: typeof schema.tournees.$inferSelect) => ({
  id: t.id, equipe: t.equipe, agentId: t.agentId, jour: jourDe(t), statut: t.statut, creeLe: t.creeLe,
  actuelle: t.actuelle as ResultatTournee, proposition: t.proposition as ResultatTournee, depot: (t.entree as { depot: Position }).depot,
});

export async function lireTournee(id: string, tx?: Base) {
  const db = tx ?? (await base());
  const t = (await db.select().from(schema.tournees).where(eq(schema.tournees.id, id)))[0];
  if (!t) throw new ErreurApi(404, "Tournée introuvable.");
  return t;
}

/** Un agent n'agit que sur sa propre tournée ; la mairie, sur toutes. */
export async function tourneeAutorisee(s: Session, id: string) {
  const t = await lireTournee(id);
  if (s.role === "agent" && t.agentId !== s.agentId) throw new ErreurApi(403, "Cette tournée n'est pas la vôtre.");
  return t;
}

/** Décision sur une tournée : une à la fois dans la ville, tout ou rien, à partir de son état du moment. */
async function decider<T>(id: string, fn: (tx: Base, t: typeof schema.tournees.$inferSelect) => Promise<T>): Promise<T> {
  const { ville: slug } = await lireTournee(id);
  return enTransaction(await base(), async (tx) => {
    await verrouillerVille(tx, slug);
    return fn(tx, await lireTournee(id, tx));
  });
}

/** Prévoit ou libère des incidents. Ceux qui ont avancé entre-temps (réparés, pris en charge…) ne bougent pas. */
async function changerPlanification(tx: Base, ids: string[], vers: "planifie" | "nouveau", auteur: Auteur, details: Record<string, unknown>) {
  if (!ids.length) return;
  const depuis = vers === "planifie" ? ["nouveau", "a_verifier"] : ["planifie"];
  const l = await tx.select({ id: schema.incidents.id }).from(schema.incidents).where(and(inArray(schema.incidents.id, ids), inArray(schema.incidents.statut, depuis)));
  for (const i of l) await changerStatut(i.id, vers, auteur, details, tx);
}

const idsArrets = (r: unknown) => (r as ResultatTournee).arrets.map((a) => a.incidentId);
const auteurDe = (a: string): Auteur => (a === "mairie" ? "mairie" : "agent");

/** L'humain déplace, retire ou ajoute un arrêt : on recalcule distance et durée, on garde la trace. */
export async function modifier(id: string, ordreIds: string[], auteur: string) {
  const t = await lireTournee(id);
  if (!["proposee", "validee"].includes(t.statut)) throw new ErreurApi(409, "Cette tournée n'est plus modifiable.");
  const v = await ville(t.ville);
  const entree = { ...(t.entree as EntreeTournee) };
  const actuelle = t.actuelle as ResultatTournee;
  const proposition = t.proposition as ResultatTournee;
  // Un arrêt ajouté à la main peut venir de n'importe quel incident ouvert.
  const manquants = ordreIds.filter((x) => !entree.candidats.some((c) => c.id === x));
  if (manquants.length) entree.candidats = [...entree.candidats, ...(await candidats(null)).filter((c) => manquants.includes(c.id))];
  const raisons: Record<string, string> = {};
  for (const a of [...proposition.arrets, ...actuelle.arrets]) raisons[a.incidentId] = a.raison;
  const r = recalculerTournee(entree, ordreIds, raisons, await grapheAJour(v));
  r.alertesAstreinte = proposition.alertesAstreinte;
  r.nonRetenus = proposition.nonRetenus.filter((n) => !ordreIds.includes(n.incidentId));
  return decider(id, async (tx, avant) => {
    if (avant.statut !== t.statut) throw new ErreurApi(409, "Cette tournée vient de changer. Rechargez-la.");
    if (avant.statut === "validee") {
      const reserves = await incidentsReserves(avant.agentId, tx);
      const deja = idsArrets(avant.actuelle);
      if (ordreIds.some((x) => reserves.has(x) && !deja.includes(x))) throw new ErreurApi(409, "Cet arrêt est déjà confié à un autre agent.");
    }
    await tx.update(schema.tournees).set({ actuelle: r, entree }).where(eq(schema.tournees.id, id));
    await tx.insert(schema.decisions).values({ objetType: "tournee", objetId: id, proposition: { ordre: idsArrets(proposition) }, choix: "modifie", raison: `Ordre choisi : ${ordreIds.length} arrêts`, auteur });
    if (avant.statut === "validee") {
      const [anciens, gardes] = [idsArrets(avant.actuelle), idsArrets(r)];
      await changerPlanification(tx, anciens.filter((x) => !gardes.includes(x)), "nouveau", auteurDe(auteur), { tournee: id, note: "Retiré de la tournée." });
      await changerPlanification(tx, gardes.filter((x) => !anciens.includes(x)), "planifie", auteurDe(auteur), { tournee: id });
    }
    return r;
  });
}

export async function valider(id: string, auteur: string, raison: string | null) {
  return decider(id, async (tx, t) => {
    if (t.statut === "validee") return { ok: true }; // double appui
    if (t.statut !== "proposee") throw new ErreurApi(409, "Cette proposition n'est plus valable. Refaites-en une.");
    const [choisis, proposes] = [idsArrets(t.actuelle), idsArrets(t.proposition)];
    const reserves = await incidentsReserves(t.agentId, tx);
    if (choisis.some((x) => reserves.has(x))) throw new ErreurApi(409, "Un arrêt vient d'être confié à un autre agent. Refaites une proposition.");
    await tx.update(schema.tournees).set({ statut: "validee" }).where(eq(schema.tournees.id, id));
    await tx.insert(schema.decisions).values({ objetType: "tournee", objetId: id, proposition: { ordre: proposes }, choix: choisis.join() === proposes.join() ? "accepte" : "modifie", raison, auteur });
    // Les incidents de la tournée passent en « planifié » ; l'habitant qui suit est prévenu.
    await changerPlanification(tx, choisis, "planifie", auteurDe(auteur), { tournee: id });
    return { ok: true };
  });
}

export async function refuser(id: string, auteur: string, raison: string | null) {
  return decider(id, async (tx, t) => {
    if (t.statut === "refusee") return;
    if (!["proposee", "validee"].includes(t.statut)) throw new ErreurApi(409, "Cette tournée est déjà close.");
    await tx.update(schema.tournees).set({ statut: "refusee" }).where(eq(schema.tournees.id, id));
    await tx.insert(schema.decisions).values({ objetType: "tournee", objetId: id, choix: "refuse", raison, auteur });
    if (t.statut === "validee") await changerPlanification(tx, idsArrets(t.actuelle), "nouveau", auteurDe(auteur), { tournee: id, note: "Tournée annulée." });
  });
}

/**
 * L'agent valide une tâche dès qu'elle est faite : l'incident passe en « résolu » tout de suite.
 * L'état d'une tâche EST celui de son incident, il n'est noté nulle part ailleurs. `faite: false` annule une erreur.
 */
export async function validerTache(id: string, incidentId: string, faite: boolean, auteur: "agent" | "mairie") {
  const t = await lireTournee(id);
  if (t.statut !== "validee") throw new ErreurApi(409, "Cette tournée n'est pas en cours.");
  if (!(t.actuelle as ResultatTournee).arrets.some((a) => a.incidentId === incidentId)) throw new ErreurApi(404, "Cette tâche n'est pas dans la tournée.");
  const db = await base();
  const inc = (await db.select({ statut: schema.incidents.statut }).from(schema.incidents).where(eq(schema.incidents.id, incidentId)))[0];
  if (!inc) throw new ErreurApi(404, "Incident introuvable.");
  if (faite === estOuvert(inc.statut)) await changerStatut(incidentId, faite ? "resolu" : "nouveau", auteur, { tournee: id });
  return { faite };
}

/** Fin de tournée : seules les tâches validées sont faites. Les autres restent ouvertes, prêtes à être redistribuées. */
export async function terminer(id: string, auteur: "agent" | "mairie") {
  return decider(id, async (tx, t) => {
    if (t.statut !== "validee") throw new ErreurApi(409, "Cette tournée n'est pas en cours.");
    const ids = idsArrets(t.actuelle);
    const incs = ids.length ? await tx.select({ statut: schema.incidents.statut }).from(schema.incidents).where(inArray(schema.incidents.id, ids)) : [];
    const restantes = incs.filter((i) => estOuvert(i.statut)).length;
    await tx.update(schema.tournees).set({ statut: "terminee" }).where(eq(schema.tournees.id, id));
    await changerPlanification(tx, ids, "nouveau", auteur, { tournee: id, note: "Tâche non faite, à reprendre." });
    return { faites: ids.length - restantes, restantes };
  });
}

export async function listeTournees() {
  const db = await base();
  return db.select().from(schema.tournees).where(ne(schema.tournees.statut, "remplacee")).orderBy(desc(schema.tournees.creeLe)).limit(50);
}

/** La tournée en cours d'un agent, sinon la dernière validée. Une tournée prévue un autre jour attend son jour. */
export async function tourneeDuJour(agentId?: string) {
  const db = await base();
  const t = schema.tournees;
  const deLAgent = agentId ? eq(t.agentId, agentId) : undefined;
  const [derniere] = await db.select().from(t).where(and(eq(t.statut, "validee"), deLAgent, or(isNull(t.jour), lte(t.jour, dateIso(new Date()))))).orderBy(desc(t.creeLe)).limit(1);
  return derniere ?? null;
}

export const DUREE_PAR_DEFAUT = reglagesTournee.dureeParDefautMin;
