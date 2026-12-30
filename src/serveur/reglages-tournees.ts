// Réglages des tournées choisis par la mairie : point de départ et règles de distribution.
import { eq } from "drizzle-orm";
import { base, schema } from "../donnees/db";
import { reglagesTournee } from "../config/reglages";
import type { ModeDistribution } from "../domaine/distribution";
import type { Position } from "../domaine/geo";
import { ville } from "./ville";

export interface ReglagesTournees {
  depot: { nom: string; position: Position; provisoire: boolean };
  mode: ModeDistribution;
  heureDebut: string;
  dureeMin: number;
  arretsMax: number;
}
const CLE = "tournees";

export async function lireReglagesTournees(): Promise<ReglagesTournees> {
  const db = await base();
  const r = (await db.select().from(schema.reglages).where(eq(schema.reglages.cle, CLE)))[0];
  const v = await ville();
  return {
    // L'adresse du local n'est pas connue : centre-ville en attendant, et c'est dit à l'écran.
    depot: { nom: "Local des agents", position: v.ville.centre as Position, provisoire: true },
    mode: "equilibre",
    heureDebut: reglagesTournee.heureDebutParDefaut,
    dureeMin: reglagesTournee.dureeParDefautMin,
    arretsMax: reglagesTournee.arretsMax,
    ...((r?.valeur as Partial<ReglagesTournees>) ?? {}),
  };
}

export async function ecrireReglagesTournees(champs: Partial<ReglagesTournees>) {
  const db = await base();
  const valeur = { ...(await lireReglagesTournees()), ...Object.fromEntries(Object.entries(champs).filter(([, v]) => v !== undefined)) };
  await db.insert(schema.reglages).values({ cle: CLE, valeur }).onConflictDoUpdate({ target: schema.reglages.cle, set: { valeur } });
  return valeur;
}
