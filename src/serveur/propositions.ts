// Rues à refaire (pannes répétées) et incidents qui s'aggravent. L'humain accepte, modifie ou refuse.
import { desc, inArray } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { estimerAggravation, pannesRepetees, comparerCouts } from "../domaine/tendances";
import { categorie as infoCategorie } from "../domaine/categories";
import { coutsHypotheses } from "../config/reglages";
import { tousIncidents } from "./incidents";
import { ville } from "./ville";
import type { Position } from "../domaine/geo";

export async function lireReglagesCouts() {
  const db = await base();
  const r = (await db.select().from(schema.reglages)).find((x) => x.cle === "couts");
  return { ...coutsHypotheses, ...((r?.valeur as object) ?? {}) } as typeof coutsHypotheses;
}

export async function ecrireCouts(valeur: typeof coutsHypotheses) {
  const db = await base();
  await db.insert(schema.reglages).values({ cle: "couts", valeur }).onConflictDoUpdate({ target: schema.reglages.cle, set: { valeur } });
  return valeur;
}

const jours = (e: ReturnType<typeof estimerAggravation>) => (e.assez && e.joursAvantSeuil !== null ? e.joursAvantSeuil : 999);

export async function propositions(maintenant = new Date()) {
  const v = await ville();
  const db = await base();
  const incidents = await tousIncidents(v.slug);
  const ouverts = incidents.filter((i) => i.statut !== "resolu" && i.statut !== "rejete");
  const ids = ouverts.map((i) => i.id);
  const ev = ids.length ? await db.select().from(schema.evenements).where(inArray(schema.evenements.incidentId, ids)).orderBy(schema.evenements.date) : [];
  const obsParIncident = new Map<string, { date: string; gravite: number }[]>();
  for (const e of ev) if (["signale", "confirme", "aggrave", "corrige", "passage_oui"].includes(e.type)) obsParIncident.set(e.incidentId, [...(obsParIncident.get(e.incidentId) ?? []), { date: e.date, gravite: e.gravite }]);

  const semaine = ouverts
    .map((i) => ({ i, est: estimerAggravation(obsParIncident.get(i.id) ?? [], maintenant) }))
    .filter((x) => x.est.assez && x.est.penteParJour > 0 && x.i.gravite < 5)
    .sort((a, b) => jours(a.est) - jours(b.est))
    .map(({ i, est }) => ({
      id: `aggravation:${i.id}`,
      incidentId: i.id,
      titre: `${i.description}`,
      raison: est.assez ? est.texte : "",
      action: est.assez && est.joursAvantSeuil !== null ? `À traiter avant le ${new Date(est.dateSeuil!).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}` : "À surveiller",
      estimation: true,
    }));

  const couts = await lireReglagesCouts();
  const reps = incidents
    .filter((i) => i.statut === "resolu" && i.resoluLe)
    .map((i) => ({ id: i.id, categorie: i.categorie, tronconId: i.tronconId, position: [i.lon, i.lat] as Position, resoluLe: i.resoluLe! }));
  const annee = [
    ...pannesRepetees(reps, maintenant).map((g) => {
      const rue = g.tronconId ? v.tronconsParId.get(g.tronconId)?.properties.nom : null;
      const c = comparerCouts(g.nombre, couts.rebouchageEuros, couts.refectionTronconEuros);
      return {
        id: `refection:${g.reparations.map((r) => r.id).sort()[0]}`,
        incidentId: g.reparations[g.reparations.length - 1].id,
        titre: `Étudier une réfection${rue ? ` : ${rue}` : ""}`,
        raison: `${g.nombre} réparations « ${infoCategorie(g.categorie)?.court ?? g.categorie} » en 6 mois au même endroit. ${c.texte}`,
        action: "Étudier une réfection plutôt que reboucher",
        estimation: false,
        position: g.position,
        dates: g.reparations.map((r) => r.resoluLe),
        comparaison: c,
      };
    }),
  ];

  const decisions = await db.select().from(schema.decisions).orderBy(desc(schema.decisions.date)).limit(50);
  return { semaine, annee, decisions, couts };
}

export interface Decision {
  objetType: "tournee" | "aggravation" | "refection";
  objetId: string;
  choix: "accepte" | "modifie" | "refuse";
  raison: string | null;
  proposition?: unknown;
}

/** La décision humaine sur une proposition est gardée telle quelle, avec son auteur. */
export async function enregistrerDecision(d: Decision, auteur: string) {
  const db = await base();
  await db.insert(schema.decisions).values({ objetType: d.objetType, objetId: d.objetId, choix: d.choix, raison: d.raison, proposition: d.proposition ?? null, auteur });
}
