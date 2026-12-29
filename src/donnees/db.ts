// Accès à la base. Sans configuration : PGlite, une base Postgres embarquée dans un dossier local.
// Avec DATABASE_URL : un Postgres hébergé. Mêmes migrations dans les deux cas.
// PGlite n'accepte qu'un seul processus : les scripts ne tournent pas pendant que le serveur l'utilise.
import path from "node:path";
import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";

export type Base = PgliteDatabase<typeof schema>;

const DOSSIER_MIGRATIONS = path.join(process.cwd(), "src", "donnees", "migrations");
export const DOSSIER_PGLITE = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".donnees", "pglite");

// Une seule instance par processus, y compris quand Next recharge les modules.
const global_ = globalThis as unknown as { __base?: Promise<Base>; __pglite?: PGlite };

async function ouvrir(): Promise<Base> {
  if (process.env.DATABASE_URL) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const db = drizzle(new Pool({ connectionString: process.env.DATABASE_URL }), { schema });
    await migrate(db, { migrationsFolder: DOSSIER_MIGRATIONS });
    return db as unknown as Base;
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

/** Ferme la base (scripts uniquement). */
export async function fermerBase() {
  await global_.__pglite?.close();
  global_.__base = undefined;
  global_.__pglite = undefined;
}

export { schema };
