import "server-only";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/models/db";
import { employees, rankPermissions, ranks } from "@/models/schema";
import { ALL_PERMISSIONS, type Permission } from "@/lib/constants";
import type { Viewer } from "@/lib/permissions";

/** Identidad técnica compartida por Fleeca Lab. */
export const LAB_SYSTEM_USER_ID = "fleeca-lab-system";
export const LAB_RANK_COOKIE = "fleeca-lab-rank";

export async function getLabViewer(): Promise<Viewer> {
  const cookieStore = await cookies();
  const parsed = Number(cookieStore.get(LAB_RANK_COOKIE)?.value ?? "1");
  const rankPosition = Number.isInteger(parsed) && parsed >= 1 && parsed <= 11 ? parsed : 1;
  const discordUsername = `lab-test-rank-${rankPosition}`;
  const [rank] = await db.select({ id: ranks.id, name: ranks.name, position: ranks.position }).from(ranks).where(eq(ranks.position, rankPosition)).limit(1);
  if (!rank) {
    return { userId: LAB_SYSTEM_USER_ID, username: "fleeca-lab", name: "Fleeca Lab", accountStatus: "aprobada", isSuperAdmin: false, employee: null, permissions: [] };
  }

  // Crea la ficha de laboratorio al primer uso si la migración de perfiles de prueba aún no se ejecutó.
  const [row] = await db.insert(employees).values({
    fullName: `LAB · ${rank.name}`,
    discordUsername,
    rankId: rank.id,
    status: "activo",
    joinedAt: new Date().toISOString().slice(0, 10),
    createdById: null,
  }).onConflictDoUpdate({
    target: employees.discordUsername,
    set: { fullName: `LAB · ${rank.name}`, rankId: rank.id, status: "activo" },
  }).returning({
    id: employees.id,
    fullName: employees.fullName,
    rankId: employees.rankId,
    status: employees.status,
    photoFileId: employees.photoFileId,
  });
  const rowWithRank = { ...row, rankName: rank.name, rankPosition: rank.position };
  const rows = await db.select({ permission: rankPermissions.permission }).from(rankPermissions).where(eq(rankPermissions.rankId, rowWithRank.rankId));
  const valid = new Set<string>(ALL_PERMISSIONS);
  const permissions = rows.map((item) => item.permission).filter((permission): permission is Permission => valid.has(permission));
  return {
    userId: LAB_SYSTEM_USER_ID,
    username: "fleeca-lab",
    name: rowWithRank.fullName,
    accountStatus: "aprobada",
    isSuperAdmin: false,
    employee: { id: rowWithRank.id, fullName: rowWithRank.fullName, rankId: rowWithRank.rankId, rankName: rowWithRank.rankName, rankPosition: rowWithRank.rankPosition, status: rowWithRank.status, photoFileId: rowWithRank.photoFileId },
    permissions,
  };
}
