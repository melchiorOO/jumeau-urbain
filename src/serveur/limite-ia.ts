// Limite d'analyses par jour : le site est ouvert à tous, un abus ne doit pas vider le crédit de l'IA.
// Compteur dans la base, donc commun à tous les serveurs en ligne. Au-delà, le signalement est gardé « à vérifier ».
import { sql } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { reglagesIa } from "../config/reglages";

const CLE = "ia-analyses-du-jour";

/** Réglage de l'hébergeur s'il est valable, sinon celui du projet. 0 : aucune photo ne part. */
export function limiteParJour(brut = process.env.IA_LIMITE_PAR_JOUR): number {
  const s = brut?.trim() ?? "";
  return /^\d{1,6}$/.test(s) ? Number(s) : reglagesIa.analysesParJour;
}

const jourDeParis = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }); // AAAA-MM-JJ

/** Prend une place si la limite du jour n'est pas atteinte. Une seule requête : deux envois simultanés ne prennent pas la même. */
export async function reserverAnalyse(maintenant = new Date(), max = limiteParJour()): Promise<boolean> {
  if (max <= 0) return false;
  const jour = jourDeParis(maintenant);
  const { cle, valeur } = schema.reglages;
  const memeJour = sql`${valeur}->>'jour' = ${jour}`;
  const lignes = await (await base())
    .insert(schema.reglages)
    .values({ cle: CLE, valeur: { jour, nb: 1 } })
    .onConflictDoUpdate({
      target: cle,
      set: { valeur: sql`case when ${memeJour} then jsonb_set(${valeur}, '{nb}', to_jsonb((${valeur}->>'nb')::int + 1)) else excluded.valeur end` },
      setWhere: sql`not (${memeJour} and (${valeur}->>'nb')::int >= ${max})`,
    })
    .returning({ cle });
  return lignes.length > 0;
}
