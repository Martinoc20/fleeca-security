import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { employees, rankPermissions, ranks, user } from "@/lib/db/schema";
import { ALL_PERMISSIONS, type AccountStatus, type EmployeeStatus, type Permission } from "@/lib/constants";

const bootstrapUsername = process.env.BOOTSTRAP_ADMIN_USERNAME?.trim().toLowerCase() || null;

export type ViewerEmployee = {
  id: string;
  fullName: string;
  rankId: number;
  rankName: string;
  rankPosition: number;
  status: EmployeeStatus;
  photoFileId: string | null;
};

export type Viewer = {
  userId: string;
  username: string;
  name: string;
  accountStatus: AccountStatus;
  isSuperAdmin: boolean;
  employee: ViewerEmployee | null;
  permissions: Permission[];
};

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

/** Versión para Server Components: deduplicada por petición. */
export const getViewer = cache(async () => loadViewer(await headers()));

export function can(viewer: Viewer | null | undefined, permission: Permission) {
  return !!viewer && viewer.accountStatus === "aprobada" && viewer.permissions.includes(permission);
}

/**
 * Regla jerárquica: solo se puede actuar sobre rangos inferiores al propio.
 * La Cúpula (posición 1) y el superadministrador pueden actuar sobre cualquiera.
 */
export function canActOnRank(viewer: Viewer, targetPosition: number) {
  if (viewer.isSuperAdmin) return true;
  if (!viewer.employee) return false;
  if (viewer.employee.rankPosition === 1) return true;
  return viewer.employee.rankPosition < targetPosition;
}

/** Para páginas del panel: exige sesión y cuenta aprobada. */
export async function requirePageViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.accountStatus !== "aprobada") redirect("/cuenta");
  return viewer;
}
