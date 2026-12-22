import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { operationParticipants, operations } from "@/lib/db/schema";
import { OPERATION_STATUS, label } from "@/lib/constants";
import { handler, notFound, parseJson, requirePermission, zUuid } from "@/lib/server/http";
import { logAudit } from "@/lib/server/audit";
import { operationSchema } from "@/lib/server/schemas";

type P = { id: string };

export const PATCH = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "operaciones.gestionar");
  const body = await parseJson(req, operationSchema.partial());
  const [current] = await db.select().from(operations).where(eq(operations.id, id)).limit(1);
  if (!current) throw notFound("Operación no encontrada.");

  await db.transaction(async (tx) => {
    const { participantIds, scheduledAt, ...rest } = body;
    const update: Partial<typeof operations.$inferInsert> = { ...rest };
    if (scheduledAt) update.scheduledAt = new Date(scheduledAt);
    if (Object.keys(update).length) await tx.update(operations).set(update).where(eq(operations.id, id));
    if (participantIds) {
      await tx.delete(operationParticipants).where(eq(operationParticipants.operationId, id));
      const unique = [...new Set(participantIds)];
      if (unique.length) await tx.insert(operationParticipants).values(unique.map((employeeId) => ({ operationId: id, employeeId })));
    }
    const statusChange = body.status && body.status !== current.status ? ` (estado: ${label(OPERATION_STATUS, current.status)} → ${label(OPERATION_STATUS, body.status)})` : "";
    await logAudit(viewer, { action: "operacion.editar", entityType: "operacion", entityId: id, summary: `Actualizó la operación «${body.title ?? current.title}»${statusChange}` }, req, tx);
  });
  return { ok: true };
});

export const DELETE = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "operaciones.gestionar");
  const [current] = await db.select({ title: operations.title }).from(operations).where(eq(operations.id, id)).limit(1);
  if (!current) throw notFound("Operación no encontrada.");
  await db.delete(operations).where(eq(operations.id, id));
  await logAudit(viewer, { action: "operacion.eliminar", entityType: "operacion", entityId: id, summary: `Eliminó la operación «${current.title}»` }, req);
  return { ok: true };
});
