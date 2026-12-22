import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, type Tx } from "@/models/db";
import { platformSettings, rankPermissions, ranks } from "@/models/schema";

export type PlatformSettingsUpdate = Partial<typeof platformSettings.$inferInsert>;

/** Configuración general (fila única id = 1); la crea si todavía no existe. */
export async function getPlatformSettings() {
  const [row] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
  if (row) return row;
  await db.insert(platformSettings).values({ id: 1 }).onConflictDoNothing();
  return (await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1))[0];
}

/** Lectura sin crear la fila (páginas públicas). */
export async function findPlatformSettings() {
  const [row] = await db.select().from(platformSettings).limit(1);
  return row ?? null;
}

export async function updatePlatformSettings(values: PlatformSettingsUpdate) {
  await getPlatformSettings();
  await db.update(platformSettings).set({ ...values, updatedAt: new Date() }).where(eq(platformSettings.id, 1));
}

// ---------- Matriz de permisos por rango ----------

export async function listRanksWithPermissions() {
  const [rankRows, perms] = await Promise.all([db.select().from(ranks).orderBy(asc(ranks.position)), db.select().from(rankPermissions)]);
  return rankRows.map((r) => ({ ...r, permissions: perms.filter((p) => p.rankId === r.id).map((p) => p.permission) }));
}

export async function getRankPermissions(rankId: number) {
  return (await db.select().from(rankPermissions).where(eq(rankPermissions.rankId, rankId))).map((p) => p.permission);
}

export async function replaceRankPermissions(rankId: number, permissions: string[], tx: Tx) {
  await tx.delete(rankPermissions).where(eq(rankPermissions.rankId, rankId));
  if (permissions.length) await tx.insert(rankPermissions).values(permissions.map((permission) => ({ rankId, permission })));
}
