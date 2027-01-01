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
  const [row] = await db.select({ id: employees.id, fullName: employees.fullName, rankId: ranks.id, rankName: ranks.name, rankPosition: ranks.position, status: employees.status, photoFileId: employees.photoFileId }).from(employees).innerJoin(ranks, eq(ranks.id, employees.rankId)).where(eq(employees.discordUsername, discordUsername)).limit(1);
  if (!row) {
    return { userId: LAB_SYSTEM_USER_ID, username: "fleeca-lab", name: "Fleeca Lab", accountStatus: "aprobada", isSuperAdmin: false, employee: null, permissions: [] };
  }
  const rows = await db.select({ permission: rankPermissions.permission }).from(rankPermissions).where(eq(rankPermissions.rankId, row.rankId));
  const valid = new Set<string>(ALL_PERMISSIONS);
  const permissions = rows.map((item) => item.permission).filter((permission): permission is Permission => valid.has(permission));
  return {
    userId: LAB_SYSTEM_USER_ID,
    username: "fleeca-lab",
    name: row.fullName,
    accountStatus: "aprobada",
    isSuperAdmin: false,
    employee: { id: row.id, fullName: row.fullName, rankId: row.rankId, rankName: row.rankName, rankPosition: row.rankPosition, status: row.status, photoFileId: row.photoFileId },
    permissions,
  };
}
