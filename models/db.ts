import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { connectionConfig, databaseUrl } from "@/lib/database-url";

/**
 * Conexión a PostgreSQL (Supabase, Neon o local) mediante node-postgres.
 * Se usa un Pool TCP estándar (compatible con Neon y con Vercel Fluid Compute)
 * porque admite transacciones, necesarias para operaciones consistentes
 * (aprobación de cuentas + vinculación de empleados, solicitudes + adjuntos, etc.).
 */
declare global {
  var __fleecaPool: Pool | undefined;
}

function createPool() {
  const url = databaseUrl();
  if (!url) {
    throw new Error("Falta la variable de entorno DATABASE_URL (cadena de conexión de Supabase o Neon).");
  }
  const { connectionString, ssl } = connectionConfig(url);
  return new Pool({
    connectionString,
    ssl,
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
}

let _db: NodePgDatabase<typeof schema> | undefined;

export function getDb(): NodePgDatabase<typeof schema> {
  if (!_db) {
    const pool = globalThis.__fleecaPool ?? createPool();
    if (process.env.NODE_ENV !== "production") globalThis.__fleecaPool = pool;
    _db = drizzle(pool, { schema, casing: "snake_case" });
  }
  return _db;
}

/** Proxy perezoso: la conexión se crea en la primera consulta, no al importar (permite compilar sin BD). */
export const db = new Proxy({} as NodePgDatabase<typeof schema>, {
  get(_target, prop, receiver) {
    const real = getDb();
    const value = Reflect.get(real, prop, receiver);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };

/** Ejecuta varias operaciones de modelos en una misma transacción. */
export function transaction<T>(fn: (tx: Tx) => Promise<T>) {
  return db.transaction(fn);
}
