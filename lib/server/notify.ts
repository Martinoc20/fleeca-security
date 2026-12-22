import "server-only";
import { after } from "next/server";
import { and, eq, inArray, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { employees, notifications, rankPermissions, user } from "@/lib/db/schema";
import type { Permission } from "@/lib/constants";
import { sendDiscordMessage, type DiscordCategory } from "@/lib/server/discord";

export type NotificationInput = {
  title: string;
  body: string;
  link?: string | null;
  category: string;
};

export async function notifyUsers(userIds: (string | null | undefined)[], n: NotificationInput) {
  const ids = [...new Set(userIds.filter((x): x is string => !!x))];
  if (ids.length === 0) return;
  await db.insert(notifications).values(
    ids.map((userId) => ({ userId, title: n.title, body: n.body, link: n.link ?? null, category: n.category })),
  );
}

/** Usuarios aprobados que poseen un permiso (por su rango) o son superadministradores. */
export async function usersWithPermission(permission: Permission) {
  const rows = await db
    .selectDistinct({ id: user.id })
    .from(user)
    .leftJoin(employees, eq(employees.userId, user.id))
    .leftJoin(rankPermissions, and(eq(rankPermissions.rankId, employees.rankId), eq(rankPermissions.permission, permission)))
    .where(and(eq(user.accountStatus, "aprobada"), or(eq(user.isSuperAdmin, true), eq(rankPermissions.permission, permission))));
  return rows.map((r) => r.id);
}

export async function notifyPermission(permission: Permission, n: NotificationInput, excludeUserId?: string) {
  const ids = (await usersWithPermission(permission)).filter((id) => id !== excludeUserId);
  await notifyUsers(ids, n);
}

export async function notifyAllApproved(n: NotificationInput, excludeUserId?: string) {
  const rows = await db.select({ id: user.id }).from(user).where(eq(user.accountStatus, "aprobada"));
  await notifyUsers(
    rows.map((r) => r.id).filter((id) => id !== excludeUserId),
    n,
  );
}

export async function userIdForEmployee(employeeId: string | null | undefined) {
  if (!employeeId) return null;
  const [row] = await db.select({ userId: employees.userId }).from(employees).where(eq(employees.id, employeeId)).limit(1);
  return row?.userId ?? null;
}

export async function userIdsForEmployees(employeeIds: string[]) {
  if (employeeIds.length === 0) return [];
  const rows = await db.select({ userId: employees.userId }).from(employees).where(inArray(employees.id, employeeIds));
  return rows.map((r) => r.userId).filter((x): x is string => !!x);
}

/** Envía a Discord después de responder, sin bloquear la petición. */
export function queueDiscord(category: DiscordCategory, title: string, description: string, url?: string) {
  after(() => sendDiscordMessage(category, title, description, url));
}
