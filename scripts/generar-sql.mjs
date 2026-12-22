// Une las migraciones en un solo script para pegar en el editor SQL de Neon.
// También las registra en drizzle.__drizzle_migrations para que `npm run db:migrate` no las repita.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const root = process.argv[2] ?? ".";
const journal = JSON.parse(readFileSync(`${root}/drizzle/meta/_journal.json`, "utf8"));
const parts = [];
parts.push(`-- =====================================================================
-- FLEECA SECURITY · Script completo de base de datos
-- Pegar entero en el editor SQL de Neon (SQL Editor) y ejecutar.
--
-- * Sirve para una base vacía y para la base anterior (con las tablas de
--   Better Auth y la tabla "employees" vieja).
-- * No borra datos. La tabla "employees" anterior queda como "employees_legacy".
-- * Se puede ejecutar más de una vez sin duplicar nada.
-- * Todo va en una transacción: si algo falla, no se cambia nada.
--
-- Generado a partir de drizzle/*.sql. No editar a mano: regenerar si cambian.
-- =====================================================================
BEGIN;
`);
for (const e of journal.entries) {
  const sql = readFileSync(`${root}/drizzle/${e.tag}.sql`, "utf8");
  const hash = createHash("sha256").update(sql).digest("hex");
  parts.push(`\n-- ---------------------------------------------------------------------\n-- ${e.tag}\n-- ---------------------------------------------------------------------\n` + sql.replace(/\r\n/g, "\n").replace(/--> statement-breakpoint/g, "") );
  parts.push(`__MIG__${e.tag}__${hash}__${e.when}`);
}
let out = parts.filter((p) => !p.startsWith("__MIG__")).join("\n");
const migs = parts.filter((p) => p.startsWith("__MIG__")).map((p) => p.split("__").filter(Boolean)).map(([, tag, hash, when]) => ({ tag, hash, when }));
out += `
-- ---------------------------------------------------------------------
-- Registro de migraciones (para que "npm run db:migrate" no las repita)
-- ---------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS drizzle;
CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (id serial PRIMARY KEY, hash text NOT NULL, created_at bigint);
${migs.map((m) => `INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
SELECT '${m.hash}', ${m.when}
WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = ${m.when}); -- ${m.tag}`).join("\n")}

COMMIT;

-- Comprobación: debería mostrar 11 rangos y 124 permisos (o más, si ya los habías cambiado).
SELECT (SELECT count(*) FROM ranks) AS rangos,
       (SELECT count(*) FROM rank_permissions) AS permisos,
       (SELECT count(*) FROM employees) AS empleados,
       (SELECT count(*) FROM "user") AS cuentas;
`;
writeFileSync(`${root}/base-de-datos.sql`, out.replace(/\n{3,}/g, "\n\n"));
console.log("ok", out.length, "bytes");
