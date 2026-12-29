import "server-only";
import { and, asc, desc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db, type Tx } from "@/models/db";
import { disciplineRecords, employeeRequests, employees, files, operationParticipants, operations, ranks, user, vehicles } from "@/models/schema";

export type EmployeeInsert = typeof employees.$inferInsert;
export type EmployeeUpdate = Partial<EmployeeInsert>;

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

// ---------- Rangos ----------

export async function getRankById(id: number) {
  const [row] = await db.select().from(ranks).where(eq(ranks.id, id)).limit(1);
  return row ?? null;
}

export async function listRanks() {
  return db.select({ id: ranks.id, name: ranks.name, position: ranks.position }).from(ranks).orderBy(ranks.position);
}

// ---------- Consultas de empleados ----------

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

/** Directorio completo, ordenado por jerarquía. */
export async function listEmployees() {
  return db
    .select({
      id: employees.id,
      fullName: employees.fullName,
      discordUsername: employees.discordUsername,
      badgeNumber: employees.badgeNumber,
      status: employees.status,
      joinedAt: employees.joinedAt,
      rankId: employees.rankId,
      rankName: ranks.name,
      rankPosition: ranks.position,
      photoFileId: employees.photoFileId,
      userId: employees.userId,
      accountUsername: user.username,
    })
    .from(employees)
    .innerJoin(ranks, eq(ranks.id, employees.rankId))
    .leftJoin(user, eq(user.id, employees.userId))
    .orderBy(asc(ranks.position), asc(employees.fullName));
}

/** Fichas sin cuenta vinculada (selector de vinculación). */
export async function listUnlinkedEmployees() {
  return db
    .select({ id: employees.id, fullName: employees.fullName, discordUsername: employees.discordUsername, rankName: ranks.name })
    .from(employees)
    .innerJoin(ranks, eq(ranks.id, employees.rankId))
    .where(isNull(employees.userId))
    .orderBy(asc(ranks.position), asc(employees.fullName));
}

/** Lista simple para selectores (operaciones, vehículos, disciplina, finanzas). */
export async function listEmployeeOptions() {
  return db
    .select({ id: employees.id, fullName: employees.fullName, rankName: ranks.name, rankPosition: ranks.position, status: employees.status, instructorTypes: employees.instructorTypes })
    .from(employees)
    .innerJoin(ranks, eq(ranks.id, employees.rankId))
    .orderBy(asc(ranks.position), asc(employees.fullName));
}

export async function getEmployeeDetail(id: string) {
  const row = await db.query.employees.findFirst({
    where: eq(employees.id, id),
    with: { rank: true, user: { columns: { id: true, username: true, accountStatus: true } } },
  });
  return row ?? null;
}

/** Ficha completa para la página de perfil. */
export async function getEmployeeProfile(id: string) {
  const [row] = await db
    .select({
      e: employees,
      rankName: ranks.name,
      rankPosition: ranks.position,
      accountUsername: user.username,
      accountStatus: user.accountStatus,
    })
    .from(employees)
    .innerJoin(ranks, eq(ranks.id, employees.rankId))
    .leftJoin(user, eq(user.id, employees.userId))
    .where(eq(employees.id, id))
    .limit(1);
  return row ?? null;
}

export async function listEmployeeRequests(employeeId: string, limit = 20) {
  return db.select().from(employeeRequests).where(eq(employeeRequests.employeeId, employeeId)).orderBy(desc(employeeRequests.createdAt)).limit(limit);
}

export async function listEmployeeDiscipline(employeeId: string) {
  return db.select().from(disciplineRecords).where(eq(disciplineRecords.employeeId, employeeId)).orderBy(desc(disciplineRecords.incidentDate));
}

export async function listEmployeeOperations(employeeId: string, limit = 10) {
  const participantOps = db.select({ id: operationParticipants.operationId }).from(operationParticipants).where(eq(operationParticipants.employeeId, employeeId));
  return db
    .select()
    .from(operations)
    .where(or(eq(operations.responsibleId, employeeId), inArray(operations.id, participantOps)))
    .orderBy(desc(operations.scheduledAt))
    .limit(limit);
}

export async function listEmployeeVehicles(employeeId: string) {
  return db.select().from(vehicles).where(eq(vehicles.assignedEmployeeId, employeeId));
}

export async function findEmployeeByDiscord(discordUsername: string, excludeId?: string) {
  const [row] = await db
    .select({ id: employees.id, fullName: employees.fullName, userId: employees.userId })
    .from(employees)
    .where(excludeId ? and(eq(employees.discordUsername, discordUsername), ne(employees.id, excludeId)) : eq(employees.discordUsername, discordUsername))
    .limit(1);
  return row ?? null;
}

export async function findEmployeeByUser(userId: string) {
  const [row] = await db.select({ id: employees.id, fullName: employees.fullName }).from(employees).where(eq(employees.userId, userId)).limit(1);
  return row ?? null;
}

/** Posición jerárquica de la ficha vinculada a una cuenta, si la tiene. */
export async function rankPositionForUser(userId: string) {
  const [row] = await db
    .select({ position: ranks.position })
    .from(employees)
    .innerJoin(ranks, eq(ranks.id, employees.rankId))
    .where(eq(employees.userId, userId))
    .limit(1);
  return row?.position ?? null;
}

export async function getEmployeePhotoId(id: string) {
  const [row] = await db.select({ photoFileId: employees.photoFileId }).from(employees).where(eq(employees.id, id)).limit(1);
  return row?.photoFileId ?? null;
}

export async function countEmployeesByStatus() {
  return db.select({ status: employees.status, n: sql<number>`count(*)::int` }).from(employees).groupBy(employees.status);
}

// ---------- Escritura ----------

export async function createEmployee(values: EmployeeInsert, tx?: Tx) {
  const [row] = await (tx ?? db).insert(employees).values(values).returning({ id: employees.id });
  return row;
}

export async function updateEmployee(id: string, values: EmployeeUpdate, tx?: Tx) {
  await (tx ?? db).update(employees).set(values).where(eq(employees.id, id));
}

export async function linkEmployeeToUser(employeeId: string, userId: string | null, tx?: Tx) {
  await (tx ?? db).update(employees).set({ userId }).where(eq(employees.id, employeeId));
}

/** Elimina la ficha y su fotografía. */
export async function deleteEmployee(id: string, photoFileId: string | null, tx: Tx) {
  await tx.delete(employees).where(eq(employees.id, id));
  if (photoFileId) await tx.delete(files).where(eq(files.id, photoFileId));
}

/** Cambia la fotografía (o la quita con null) y borra la anterior. */
export async function replaceEmployeePhoto(id: string, newFileId: string | null, oldFileId: string | null, tx: Tx) {
  await tx.update(employees).set({ photoFileId: newFileId }).where(eq(employees.id, id));
  if (oldFileId) await tx.delete(files).where(eq(files.id, oldFileId));
}

/** Todo lo que muestra la ficha; cada bloque solo se consulta si el usuario puede verlo. */
export async function getEmployeeProfileData(id: string, see: { isSelf: boolean; requests: boolean; discipline: boolean; operations: boolean }) {
  const emp = await getEmployeeProfile(id);
  if (!emp) return null;
  const [requests, discipline, ops, assignedVehicles, rankList] = await Promise.all([
    see.requests ? listEmployeeRequests(id) : Promise.resolve([]),
    see.discipline ? listEmployeeDiscipline(id) : Promise.resolve([]),
    see.operations ? listEmployeeOperations(id) : Promise.resolve([]),
    listEmployeeVehicles(id),
    listRanks(),
  ]);
  return { emp, isSelf: see.isSelf, seeRequests: see.requests, seeDiscipline: see.discipline, requests, discipline, ops, assignedVehicles, rankList };
}

export type EmployeeProfileData = NonNullable<Awaited<ReturnType<typeof getEmployeeProfileData>>>;
