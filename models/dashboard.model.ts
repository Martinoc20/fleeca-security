import "server-only";
import { and, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/models/db";
import { auditLogs, employeeRequests, employees, notices, notifications, operations, ranks, user, vehicles } from "@/models/schema";
import { can, type Viewer } from "@/lib/permissions";

/** Datos reales del panel principal. Cada bloque solo se consulta si el usuario puede verlo. */
export async function getDashboardData(viewer: Viewer) {
  const [statusCounts, rankRows, latestNotices] = await Promise.all([
    db.select({ status: employees.status, n: count() }).from(employees).groupBy(employees.status),
    db.select({ name: ranks.name, position: ranks.position, n: count(employees.id) }).from(ranks).leftJoin(employees, eq(employees.rankId, ranks.id)).groupBy(ranks.id).orderBy(ranks.position),
    db.select().from(notices).where(eq(notices.status, "publicado")).orderBy(desc(notices.pinned), desc(notices.publishedAt)).limit(3),
  ]);
  const byStatus = Object.fromEntries(statusCounts.map((s) => [s.status, s.n])) as Record<string, number>;
  const total = statusCounts.reduce((s, x) => s + x.n, 0);

  const pendingAccounts = can(viewer, "cuentas.gestionar")
    ? (await db.select({ n: count() }).from(user).where(eq(user.accountStatus, "pendiente")))[0].n
    : null;
  const pendingRequests = can(viewer, "solicitudes.revisar")
    ? (await db.select({ n: count() }).from(employeeRequests).where(eq(employeeRequests.status, "pendiente")))[0].n
    : null;
  const ownPending = viewer.employee
    ? (await db.select({ n: count() }).from(employeeRequests).where(and(eq(employeeRequests.employeeId, viewer.employee.id), eq(employeeRequests.status, "pendiente"))))[0].n
    : 0;

  const upcomingOps = can(viewer, "operaciones.ver")
    ? await db
        .select({ id: operations.id, title: operations.title, type: operations.type, status: operations.status, scheduledAt: operations.scheduledAt })
        .from(operations)
        .where(inArray(operations.status, ["programada", "en_curso"]))
        .orderBy(operations.scheduledAt)
        .limit(4)
    : null;
  const availableVehicles = can(viewer, "vehiculos.ver")
    ? (await db.select({ n: count() }).from(vehicles).where(eq(vehicles.status, "disponible")))[0].n
    : null;

  const activity = can(viewer, "auditoria.ver")
    ? (await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(6)).map((a) => ({ id: String(a.id), title: a.summary, detail: a.actorName, date: a.createdAt, link: null as string | null }))
    : (
        await db
          .select()
          .from(notifications)
          .where(and(eq(notifications.userId, viewer.userId), gte(notifications.createdAt, sql`now() - interval '30 days'`)))
          .orderBy(desc(notifications.createdAt))
          .limit(6)
      ).map((n) => ({ id: n.id, title: n.title, detail: n.body, date: n.createdAt, link: n.link }));

  return { byStatus, total, rankRows, latestNotices, pendingAccounts, pendingRequests, ownPending, upcomingOps, availableVehicles, activity };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
