import { defineConfig } from "drizzle-kit";
import { connectionConfig, databaseUrl } from "./lib/database-url";

// Carga .env.local / .env si existen (Node >= 20.12).
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    /* archivo inexistente */
  }
}

/** Credenciales para drizzle-kit con el mismo tratamiento de SSL que la app. */
function credentials() {
  const url = databaseUrl();
  if (!url) return { url: "" };
  const { connectionString, ssl } = connectionConfig(url);
  const u = new URL(connectionString);
  return {
    host: u.hostname,
    port: Number(u.port || 5432),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.slice(1) || "postgres"),
    ssl: ssl ?? false,
  };
}

export default defineConfig({
  schema: "./models/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: credentials(),
  strict: true,
  verbose: true,
});
