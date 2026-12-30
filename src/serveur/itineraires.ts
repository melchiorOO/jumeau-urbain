// Trajets : réseau des rues avec les vitesses apprises, et recalcul du chemin d'un agent sorti du tracé.
import { eq } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { matriceDistances, type Graphe } from "../domaine/graphe";
import type { Position } from "../domaine/geo";
import type { EntreeTournee, ResultatTournee } from "../domaine/tournee";
import { cumuler, kmMesures, mesurer, vitessesApprises, type Mesures, type PointTrajet } from "../domaine/vitesses";
import { ErreurApi } from "./erreurs";
import { lireTournee } from "./tournees";
import { ville, type VilleChargee } from "./ville";

const cleDe = (slug: string) => `vitesses-apprises:${slug}`;

async function lireMesures(slug: string): Promise<Mesures> {
  const db = await base();
  return ((await db.select().from(schema.reglages).where(eq(schema.reglages.cle, cleDe(slug))))[0]?.valeur as Mesures | undefined) ?? {};
}

/** Le réseau des rues de la ville, durées à jour. */
export async function grapheAJour(v: VilleChargee): Promise<Graphe> {
  v.graphe.reglerVitesses(vitessesApprises(await lireMesures(v.slug)));
  return v.graphe;
}

/** Trajet GPS d'un agent : seuls les cumuls par type de voie sont gardés, les positions sont oubliées. */
export async function apprendre(points: PointTrajet[]) {
  const v = await ville();
  const db = await base();
  const nouvelles = mesurer(points, v.graphe);
  if (!Object.keys(nouvelles).length) return { kmMesures: kmMesures(await lireMesures(v.slug)) };
  const cle = cleDe(v.slug);
  return db.transaction(async (tx) => {
    const ligne = (await tx.select().from(schema.reglages).where(eq(schema.reglages.cle, cle)).for("update"))[0];
    const valeur = cumuler((ligne?.valeur as Mesures | undefined) ?? {}, nouvelles);
    await tx.insert(schema.reglages).values({ cle, valeur }).onConflictDoUpdate({ target: schema.reglages.cle, set: { valeur } });
    return { kmMesures: kmMesures(valeur) };
  });
}

export async function etatApprentissage() {
  return { kmMesures: kmMesures(await lireMesures((await ville()).slug)) };
}

/** Nouveau tracé depuis la position de l'agent. L'ordre validé par la mairie n'est pas changé, seul le chemin l'est. */
export async function recalculer(tourneeId: string, position: Position, restants: string[], capVehicule?: number) {
  const t = await lireTournee(tourneeId);
  if (t.statut !== "validee") throw new ErreurApi(409, "Cette tournée n'est pas en cours.");
  const entree = t.entree as EntreeTournee;
  const aFaire = (t.actuelle as ResultatTournee).arrets.filter((a) => restants.includes(a.incidentId));
  const positions = aFaire.map((a) => entree.candidats.find((c) => c.id === a.incidentId)?.position);
  if (aFaire.length !== restants.length || positions.some((p) => !p)) throw new ErreurApi(409, "Cette tournée a changé. Rouvrez-la.");
  const etapes = [position, ...(positions as Position[]), entree.depot];
  const m = matriceDistances(etapes, await grapheAJour(await ville(t.ville)), capVehicule);
  return { trace: etapes.slice(1).flatMap((_, i) => m.trace(i, i + 1)) };
}
