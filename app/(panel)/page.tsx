import Link from "next/link";
import { and, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import {
  Users, UserCheck, Clock3, UserMinus, ClipboardList, CarFront, Megaphone, Activity, ArrowUpRight, UserPlus, FolderOpen, Info, Bell,
} from "lucide-react";
import { db } from "@/lib/db";
import { auditLogs, employeeRequests, employees, notices, notifications, operations, ranks, user, vehicles } from "@/lib/db/schema";
import { requirePageViewer, can } from "@/lib/server/viewer";
import { NAV } from "@/components/fleeca/nav";
import { Badge, Button, EmptyState, Panel, SectionHeading, StatCard } from "@/components/fleeca/ui";
import { OPERATION_STATUS, label } from "@/lib/constants";
import { fmtDateTime } from "@/lib/format";

export default async function DashboardPage() {
  const viewer = await requirePageViewer();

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
    : (await db
        .select()
        .from(notifications)
        .where(and(eq(notifications.userId, viewer.userId), gte(notifications.createdAt, sql`now() - interval '30 days'`)))
        .orderBy(desc(notifications.createdAt))
        .limit(6)).map((n) => ({ id: n.id, title: n.title, detail: n.body, date: n.createdAt, link: n.link }));

  const quick = NAV.filter((n) => n.href !== "/" && (!n.permission || viewer.permissions.includes(n.permission))).slice(0, 6);
  const longDate = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" }).format(new Date());
  const today = longDate.charAt(0).toUpperCase() + longDate.slice(1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-gray-500">{today}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Resumen general</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Bienvenido, {viewer.name}. Centro administrativo de Fleeca Security.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/recursos">
            <Button variant="ghost">
              <FolderOpen size={15} /> Mis solicitudes
            </Button>
          </Link>
          {can(viewer, "personal.crear") && (
            <Link href="/personal?nuevo=1">
              <Button>
                <UserPlus size={15} /> Añadir empleado
              </Button>
            </Link>
          )}
        </div>
      </div>

      {viewer.isSuperAdmin && !viewer.employee && (
        <Panel className="flex flex-wrap items-center gap-3 border-blue-200 bg-blue-50/60 p-4 dark:border-blue-900 dark:bg-blue-950/20">
          <Info size={18} className="text-blue-600" />
          <p className="flex-1 text-xs leading-5 text-blue-900 dark:text-blue-200">
            Has entrado como administrador principal. Registra tu propia ficha en <b>Personal</b> con tu usuario de Discord: se vinculará automáticamente a tu cuenta.
          </p>
          <Link href="/personal?nuevo=1">
            <Button size="sm">Crear mi ficha</Button>
          </Link>
        </Panel>
      )}
      {!viewer.isSuperAdmin && !viewer.employee && (
        <Panel className="flex items-center gap-3 border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900 dark:bg-amber-950/20">
          <Info size={18} className="text-amber-600" />
          <p className="text-xs leading-5 text-amber-900 dark:text-amber-200">Tu cuenta está aprobada pero aún no está vinculada a una ficha de empleado. Los permisos se asignan según el rango de tu ficha: contacta con RRHH o la administración.</p>
        </Panel>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Personal registrado" value={total} detail="Empleados en plantilla" icon={Users} />
        <StatCard title="Activos" value={byStatus.activo ?? 0} detail="Disponibles para servicio" icon={UserCheck} tone="blue" />
        <StatCard title="En ausencia" value={byStatus.ausencia ?? 0} detail="Ausencias en vigor" icon={Clock3} tone="amber" />
        <StatCard title="Baja de actividad" value={byStatus.baja_actividad ?? 0} detail="Inactivos temporalmente" icon={UserMinus} tone="violet" />
      </div>

      {(pendingAccounts !== null || pendingRequests !== null || upcomingOps !== null || availableVehicles !== null) && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {pendingAccounts !== null && (
            <Link href="/personal?tab=cuentas">
              <StatCard title="Cuentas pendientes" value={pendingAccounts} detail="Requieren revisión" icon={UserPlus} tone={pendingAccounts ? "amber" : "gray"} />
            </Link>
          )}
          {pendingRequests !== null && (
            <Link href="/recursos?vista=revision">
              <StatCard title="Solicitudes pendientes" value={pendingRequests} detail="Ausencias y bajas por revisar" icon={FolderOpen} tone={pendingRequests ? "amber" : "gray"} />
            </Link>
          )}
          {upcomingOps !== null && <StatCard title="Operaciones activas" value={upcomingOps.length} detail="Programadas o en curso (próximas)" icon={ClipboardList} tone="violet" />}
          {availableVehicles !== null && <StatCard title="Vehículos disponibles" value={availableVehicles} detail="Listos para asignar" icon={CarFront} tone="green" />}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <Panel className="p-5 md:p-6">
          <SectionHeading
            title="Distribución del personal"
            description="Empleados organizados por rango."
            action={
              can(viewer, "personal.ver") ? (
                <Link href="/personal">
                  <Button variant="ghost" size="sm">
                    Ver personal <ArrowUpRight size={14} />
                  </Button>
                </Link>
              ) : undefined
            }
          />
          {total === 0 ? (
            <EmptyState icon={Users} title="Aún no hay empleados registrados" description="Las estadísticas aparecerán cuando se registren fichas en Personal." />
          ) : (
            <div className="space-y-3.5">
              {rankRows.map((r) => (
                <div key={r.name} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 text-xs text-gray-500">{r.name}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-[#2a3a2e]">
                    <div className="h-full rounded-full bg-[#159653] transition-all" style={{ width: `${(r.n / total) * 100}%` }} />
                  </div>
                  <span className="w-6 text-right text-xs font-semibold">{r.n}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="p-5 md:p-6">
          <SectionHeading
            title={can(viewer, "auditoria.ver") ? "Actividad reciente" : "Tus avisos recientes"}
            description={can(viewer, "auditoria.ver") ? "Últimas acciones registradas en la plataforma." : "Notificaciones de los últimos 30 días."}
            action={
              <Link href={can(viewer, "auditoria.ver") ? "/auditoria" : "/notificaciones"} className="text-xs font-semibold text-[#087c45] dark:text-[#79d99e]">
                Ver todo
              </Link>
            }
          />
          {activity.length === 0 ? (
            <EmptyState icon={Bell} title="Sin actividad todavía" />
          ) : (
            <div className="space-y-4">
              {activity.map((a) => (
                <div key={a.id} className="flex gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#eaf5ee] text-[#087c45] dark:bg-[#1d3928] dark:text-[#79d99e]">
                    <Activity size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    {a.link ? (
                      <Link href={a.link} className="text-xs font-semibold hover:underline">
                        {a.title}
                      </Link>
                    ) : (
                      <p className="text-xs font-semibold">{a.title}</p>
                    )}
                    <p className="mt-1 line-clamp-2 text-[11px] text-gray-500">{a.detail}</p>
                    <p className="mt-1 text-[10px] text-gray-400">{fmtDateTime(a.date)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Panel className="p-5">
          <SectionHeading
            title="Últimos comunicados"
            description="Información institucional publicada."
            action={
              <Link href="/comunicados" className="text-xs font-semibold text-[#087c45] dark:text-[#79d99e]">
                Ver comunicados
              </Link>
            }
          />
          {latestNotices.length === 0 ? (
            <EmptyState icon={Megaphone} title="No hay comunicados publicados" />
          ) : (
            <div className="space-y-3">
              {latestNotices.map((n) => (
                <Link key={n.id} href="/comunicados" className="block rounded-xl border border-[#edf0ee] p-4 transition hover:border-[#b8d9c4] dark:border-[#35473a]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold">{n.title}</p>
                    {n.pinned && <Badge tone="green">Destacado</Badge>}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-gray-500">{n.content}</p>
                  <p className="mt-2 text-[10px] text-gray-400">
                    {n.authorName} · {fmtDateTime(n.publishedAt)}
                  </p>
                </Link>
              ))}
            </div>
          )}
          {ownPending > 0 && (
            <p className="mt-4 rounded-xl bg-blue-50 p-3 text-xs text-blue-800 dark:bg-blue-950/30 dark:text-blue-200">
              Tienes {ownPending} solicitud{ownPending > 1 ? "es" : ""} pendiente{ownPending > 1 ? "s" : ""} de revisión. <Link href="/recursos" className="font-semibold underline">Ver estado</Link>
            </p>
          )}
        </Panel>

        <div className="space-y-5">
          {upcomingOps && (
            <Panel className="p-5">
              <SectionHeading title="Próximas operaciones" action={<Link href="/operaciones" className="text-xs font-semibold text-[#087c45] dark:text-[#79d99e]">Gestionar</Link>} />
              {upcomingOps.length === 0 ? (
                <p className="py-4 text-center text-xs text-gray-400">No hay operaciones programadas.</p>
              ) : (
                <div className="space-y-2">
                  {upcomingOps.map((o) => (
                    <div key={o.id} className="flex items-center gap-3 rounded-xl bg-[#f8faf8] p-3 dark:bg-[#202e24]">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">{o.title}</p>
                        <p className="text-[10px] text-gray-500">
                          {o.type} · {fmtDateTime(o.scheduledAt)}
                        </p>
                      </div>
                      <Badge status={o.status}>{label(OPERATION_STATUS, o.status)}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          )}
          <Panel className="p-5">
            <SectionHeading title="Accesos rápidos" description="Secciones disponibles según tus permisos." />
            <div className="grid grid-cols-2 gap-3">
              {quick.map((a) => (
                <Link key={a.href} href={a.href} className="flex items-center gap-2 rounded-xl border border-[#e8eee9] p-3 text-left text-xs font-semibold hover:border-[#b8d9c4] hover:bg-[#f7fbf8] dark:border-[#35473a] dark:hover:bg-[#203528]">
                  <a.icon size={17} className="text-[#087c45] dark:text-[#79d99e]" />
                  {a.label}
                </Link>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
