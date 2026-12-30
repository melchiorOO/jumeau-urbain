// Accès à la base. Sans configuration : PGlite, une base Postgres embarquée dans un dossier local.
// Avec DATABASE_URL, ou la base que Netlify fournit au site en ligne : un Postgres hébergé. Mêmes migrations dans les deux cas.
// PGlite n'accepte qu'un seul processus : les scripts ne tournent pas pendant que le serveur l'utilise.
import path from "node:path";
import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { sql } from "drizzle-orm";
import * as schema from "./schema";

export type Base = PgliteDatabase<typeof schema>;

const DOSSIER_MIGRATIONS = path.join(process.cwd(), "src", "donnees", "migrations");
export const DOSSIER_PGLITE = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".donnees", "pglite");

// Une seule instance par processus, y compris quand Next recharge les modules.
const global_ = globalThis as unknown as { __base?: Promise<Base>; __pglite?: PGlite };

/** Adresse du Postgres hébergé : la nôtre d'abord, sinon celle de Netlify. Aucune : base locale PGlite. */
export function adressePostgres(env: Record<string, string | undefined> = process.env): string | null {
  return env.DATABASE_URL || env.NETLIFY_DB_URL || null;
}

// Numéro quelconque mais fixe : en ligne, deux serveurs qui démarrent ensemble ne migrent pas en même temps.
const VERROU_MIGRATIONS = 20270113;

async function ouvrir(): Promise<Base> {
  const adresse = adressePostgres();
  if (adresse) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const reserve = new Pool({ connectionString: adresse, max: 5, keepAlive: true, connectionTimeoutMillis: 10_000 });
    // Une connexion au repos coupée par l'hébergeur ne doit pas arrêter le serveur : la réserve en rouvre une.
    reserve.on("error", (e) => console.error("[base] connexion au repos perdue :", e.message));
    const client = await reserve.connect();
    try {
      await client.query("select pg_advisory_lock($1)", [VERROU_MIGRATIONS]);
      await migrate(drizzle(client), { migrationsFolder: DOSSIER_MIGRATIONS });
    } finally {
      await client.query("select pg_advisory_unlock($1)", [VERROU_MIGRATIONS]).catch(() => {});
      client.release();
    }
    return drizzle(reserve, { schema }) as unknown as Base;
  }
  mkdirSync(path.dirname(DOSSIER_PGLITE), { recursive: true });
  const client = new PGlite(DOSSIER_PGLITE);
  global_.__pglite = client;
  const db = drizzlePglite({ client, schema });
  await migratePglite(db, { migrationsFolder: DOSSIER_MIGRATIONS });
  return db;
}

export function base(): Promise<Base> {
  global_.__base ??= ouvrir().catch((e) => {
    global_.__base = undefined;
    throw e;
  });
  return global_.__base;
}

/**
 * Tout ou rien : si une étape échoue, aucune n'est gardée. Dans `fn`, utiliser SEULEMENT `tx`, jamais `base()` :
 * PGlite n'a qu'une connexion, un second accès attendrait sans fin.
 */
export function enTransaction<T>(db: Base, fn: (tx: Base) => Promise<T>): Promise<T> {
  return db.transaction((tx) => fn(tx as unknown as Base));
}

/** Un seul à la fois par ville jusqu'à la fin de la transaction : deux signalements simultanés voient le même incident. */
export async function verrouillerVille(tx: Base, slug: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(${VERROU_MIGRATIONS}, hashtext(${slug}))`);
}

/** Ferme la base (scripts uniquement). */
export async function fermerBase() {
  await global_.__pglite?.close();
  global_.__base = undefined;
  global_.__pglite = undefined;
}

export { schema };
