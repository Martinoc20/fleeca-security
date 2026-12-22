import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { employees, ranks } from "@/lib/db/schema";
import { forbidden, notFound } from "@/lib/server/http";
import { canActOnRank, type Viewer } from "@/lib/server/viewer";

/**
 * Sincroniza el estado laboral con las solicitudes aprobadas:
 *  - Aplica Ausencia/Baja de actividad cuando la solicitud entra en vigor.
 *  - Devuelve a Activo cuando la solicitud que fijó el estado finaliza o deja de estar aprobada.
 * Es idempotente y barato; se ejecuta al cargar el panel y al revisar solicitudes.
 */
export async function syncEmployeeStatuses() {
  await db.execute(sql`
    UPDATE employees e
    SET status = 'activo', status_request_id = NULL, updated_at = now()
    FROM employee_requests r
    WHERE e.status_request_id = r.id
      AND (r.status <> 'aprobada' OR (r.end_date IS NOT NULL AND r.end_date < current_date))
  `);
  await db.execute(sql`
    UPDATE employees e
    SET status = r.type, status_request_id = r.id, updated_at = now()
    FROM employee_requests r
    WHERE r.employee_id = e.id
      AND r.status = 'aprobada'
      AND r.start_date <= current_date
      AND (r.end_date IS NULL OR r.end_date >= current_date)
      AND e.status_request_id IS DISTINCT FROM r.id
      AND e.status_request_id IS NULL
  `);
}

export async function getEmployeeWithRank(id: string) {
  const [row] = await db
    .select({
      id: employees.id,
      fullName: employees.fullName,
      discordUsername: employees.discordUsername,
      userId: employees.userId,
      rankId: employees.rankId,
      rankName: ranks.name,
      rankPosition: ranks.position,
      status: employees.status,
    })
    .from(employees)
    .innerJoin(ranks, eq(ranks.id, employees.rankId))
    .where(eq(employees.id, id))
    .limit(1);
  return row ?? null;
}

/** Carga el empleado y comprueba la regla jerárquica para el usuario actual. */
export async function loadManageableEmployee(viewer: Viewer, id: string, opts: { allowSelf?: boolean } = {}) {
  const emp = await getEmployeeWithRank(id);
  if (!emp) throw notFound("Empleado no encontrado.");
  const isSelf = viewer.employee?.id === emp.id;
  if (isSelf && opts.allowSelf) return emp;
  if (isSelf && !viewer.isSuperAdmin) throw forbidden("No puedes realizar esta acción sobre tu propia ficha.");
  if (!canActOnRank(viewer, emp.rankPosition)) throw forbidden("Solo puedes gestionar personal de rango inferior al tuyo.");
  return emp;
}

export async function getRankById(id: number) {
  const [row] = await db.select().from(ranks).where(eq(ranks.id, id)).limit(1);
  return row ?? null;
}

export async function listRanks() {
  return db.select({ id: ranks.id, name: ranks.name, position: ranks.position }).from(ranks).orderBy(ranks.position);
}
