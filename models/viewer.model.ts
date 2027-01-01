import "server-only";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/models/db";
import { employees, rankPermissions, ranks, user } from "@/models/schema";
import { ALL_PERMISSIONS, type EmployeeStatus, type Permission } from "@/lib/constants";
import type { Viewer, ViewerEmployee } from "@/lib/permissions";

export { can, canActOnRank, type Viewer, type ViewerEmployee } from "@/lib/permissions";

const bootstrapUsername = process.env.BOOTSTRAP_ADMIN_USERNAME?.trim().toLowerCase() || null;

/** Lee la sesión de Better Auth y, a continuación, el estado actualizado de la cuenta en BD. */
export async function loadViewer(requestHeaders: Headers): Promise<Viewer | null> {
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return null;

  const [row] = await db
    .select({
      userId: user.id,
      username: user.username,
      name: user.name,
      accountStatus: user.accountStatus,
      isSuperAdmin: user.isSuperAdmin,
      employeeId: employees.id,
      fullName: employees.fullName,
      rankId: employees.rankId,
      status: employees.status,
      photoFileId: employees.photoFileId,
      rankName: ranks.name,
      rankPosition: ranks.position,
    })
    .from(user)
    .leftJoin(employees, eq(employees.userId, user.id))
    .leftJoin(ranks, eq(ranks.id, employees.rankId))
    .where(eq(user.id, session.user.id))
    .limit(1);
  if (!row) return null;

  // Cuenta del administrador inicial que ya existía antes de instalar esta versión:
  // se promueve al iniciar sesión, solo si todavía no hay ningún administrador principal.
  if (!row.isSuperAdmin && bootstrapUsername && row.username?.toLowerCase() === bootstrapUsername) {
    const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.isSuperAdmin, true)).limit(1);
    if (!existing) {
      await db
        .update(user)
        .set({ isSuperAdmin: true, accountStatus: "aprobada", reviewedAt: new Date(), reviewNote: "Administrador principal (BOOTSTRAP_ADMIN_USERNAME)." })
        .where(eq(user.id, row.userId));
      row.isSuperAdmin = true;
      row.accountStatus = "aprobada";
    }
  }

  const employee: ViewerEmployee | null =
    row.employeeId && row.rankId != null && row.rankName && row.rankPosition != null
      ? {
          id: row.employeeId,
          fullName: row.fullName ?? row.name,
          rankId: row.rankId,
          rankName: row.rankName,
          rankPosition: row.rankPosition,
          status: (row.status ?? "activo") as EmployeeStatus,
          photoFileId: row.photoFileId ?? null,
        }
      : null;

  let permissions: Permission[] = [];
  if (row.accountStatus === "aprobada") {
    if (row.isSuperAdmin) {
      permissions = [...ALL_PERMISSIONS];
    } else if (employee) {
      const perms = await db
        .select({ permission: rankPermissions.permission })
        .from(rankPermissions)
        .where(eq(rankPermissions.rankId, employee.rankId));
      const valid = new Set<string>(ALL_PERMISSIONS);
      permissions = perms.map((p) => p.permission).filter((p): p is Permission => valid.has(p));
    }
  }

  return {
    userId: row.userId,
    username: row.username ?? "",
    name: employee?.fullName ?? row.name,
    accountStatus: row.accountStatus,
    isSuperAdmin: row.isSuperAdmin,
    employee,
    permissions,
  };
}
