import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db, type Tx } from "@/models/db";
import { employeeRequestEvents, employeeRequestFiles, employeeRequests, employees, files, ranks } from "@/models/schema";
import type { RequestStatus } from "@/lib/constants";

export type RequestInsert = typeof employeeRequests.$inferInsert;

/** Solicitudes (ausencia / baja de actividad) con el empleado y el número de adjuntos; sin employeeId devuelve todas. */
export async function listRequests(opts: { employeeId?: string; limit?: number } = {}) {
  const query = db
    .select({
      id: employeeRequests.id,
      type: employeeRequests.type,
      reason: employeeRequests.reason,
      startDate: employeeRequests.startDate,
      endDate: employeeRequests.endDate,
      status: employeeRequests.status,
      createdAt: employeeRequests.createdAt,
      employeeId: employees.id,
      employeeName: employees.fullName,
      rankName: ranks.name,
      rankPosition: ranks.position,
      files: sql<number>`(select count(*)::int from ${employeeRequestFiles} where ${employeeRequestFiles.requestId} = ${employeeRequests.id})`,
    })
    .from(employeeRequests)
    .innerJoin(employees, eq(employees.id, employeeRequests.employeeId))
    .innerJoin(ranks, eq(ranks.id, employees.rankId))
    .where(opts.employeeId ? eq(employeeRequests.employeeId, opts.employeeId) : undefined)
    .orderBy(desc(employeeRequests.createdAt));
  return opts.limit ? query.limit(opts.limit) : query;
}

export type RequestListItem = Awaited<ReturnType<typeof listRequests>>[number];

/** Solicitudes pendientes más recientes (panel principal). */
export async function countPendingRequests() {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(employeeRequests).where(eq(employeeRequests.status, "pendiente"));
  return row?.n ?? 0;
}

/** Solicitud con datos del empleado y su posición jerárquica. */
export async function getRequestWithEmployee(id: string) {
  const [row] = await db
    .select({
      request: employeeRequests,
      employeeName: employees.fullName,
      employeeUserId: employees.userId,
      rankName: ranks.name,
      rankPosition: ranks.position,
    })
    .from(employeeRequests)
    .innerJoin(employees, eq(employees.id, employeeRequests.employeeId))
    .innerJoin(ranks, eq(ranks.id, employees.rankId))
    .where(eq(employeeRequests.id, id))
    .limit(1);
  return row ?? null;
}

export async function listRequestAttachments(requestId: string) {
  return db
    .select({ id: files.id, name: files.name, mimeType: files.mimeType, size: files.size })
    .from(employeeRequestFiles)
    .innerJoin(files, eq(files.id, employeeRequestFiles.fileId))
    .where(eq(employeeRequestFiles.requestId, requestId));
}

export async function listRequestEvents(requestId: string) {
  return db.select().from(employeeRequestEvents).where(eq(employeeRequestEvents.requestId, requestId)).orderBy(asc(employeeRequestEvents.createdAt));
}

/** ¿Hay una solicitud pendiente o aprobada que se solape con esas fechas? */
export async function hasOverlap(employeeId: string, startDate: string, endDate: string | null) {
  const end = endDate ?? "9999-12-31";
  const [row] = await db
    .select({ id: employeeRequests.id })
    .from(employeeRequests)
    .where(
      and(
        eq(employeeRequests.employeeId, employeeId),
        inArray(employeeRequests.status, ["pendiente", "aprobada"]),
        lte(employeeRequests.startDate, end),
        or(isNull(employeeRequests.endDate), gte(employeeRequests.endDate, startDate)),
      ),
    )
    .limit(1);
  return !!row;
}

export async function createRequest(values: RequestInsert, fileIds: string[], tx: Tx) {
  const [created] = await tx.insert(employeeRequests).values(values).returning({ id: employeeRequests.id });
  if (fileIds.length) await tx.insert(employeeRequestFiles).values(fileIds.map((fileId) => ({ requestId: created.id, fileId })));
  return created;
}

export async function setRequestStatus(
  id: string,
  status: RequestStatus,
  review: { note: string | null; reviewerId: string } | null,
  tx: Tx,
) {
  await tx
    .update(employeeRequests)
    .set(review ? { status, reviewNote: review.note, reviewedById: review.reviewerId, reviewedAt: new Date() } : { status })
    .where(eq(employeeRequests.id, id));
}

/** Añade una entrada al historial de la solicitud. */
export async function addRequestEvent(
  values: { requestId: string; action: string; note: string | null; actorUserId: string; actorName: string },
  tx?: Tx,
) {
  await (tx ?? db).insert(employeeRequestEvents).values(values);
}
