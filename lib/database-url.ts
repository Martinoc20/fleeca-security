/**
 * Configuración de conexión a PostgreSQL a partir de la cadena de conexión.
 * Compatible con Supabase (recomendado), Neon y PostgreSQL local. Sin dependencias de servidor:
 * la usan la app (models/db.ts) y drizzle-kit (drizzle.config.ts).
 */
import type { ConnectionOptions } from "node:tls";

/** DATABASE_URL o, si no existe, las variables que crea la integración de Supabase en Vercel. */
export function databaseUrl() {
  return (process.env.DATABASE_URL || process.env.POSTGRES_URL || "").trim();
}

// Parámetros que no entiende node-postgres o que se resuelven aquí.
const STRIP = ["sslmode", "sslrootcert", "sslcert", "sslkey", "uselibpqcompat", "pgbouncer", "supa"];

export function isSupabaseHost(hostname: string) {
  return /\.supabase\.(co|com)$/i.test(hostname);
}

export function connectionConfig(url: string): { connectionString: string; ssl?: boolean | ConnectionOptions; host: string } {
  const u = new URL(url);
  const sslmode = u.searchParams.get("sslmode");
  for (const p of STRIP) u.searchParams.delete(p);
  const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(u.hostname);
  const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, "\n");

  let ssl: boolean | ConnectionOptions | undefined;
  if (sslmode === "disable") ssl = false;
  else if (ca) ssl = { ca, rejectUnauthorized: true }; // certificado verificado con la CA indicada
  else if (isSupabaseHost(u.hostname)) ssl = { rejectUnauthorized: false }; // Supabase firma con su propia CA: conexión cifrada
  else if (sslmode && !local) ssl = { rejectUnauthorized: true }; // Neon y similares (CA pública)
  return { connectionString: u.toString(), ssl, host: u.hostname };
}
