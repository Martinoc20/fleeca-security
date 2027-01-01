import "server-only";
import { OPERATION_STATUS, label } from "@/lib/constants";
import { handler, notFound, parseJson, requirePermission, zUuid } from "@/controllers/base/http";
import { operationSchema } from "@/controllers/validators/schemas";
import * as Operation from "@/models/operation.model";
import { transaction } from "@/models/db";
import { logAudit } from "@/models/audit.model";
import { notifyUsers, queueDiscord, userIdsForEmployees } from "@/models/notification.model";

type P = { id: string };

// GET /api/operaciones
export const list = handler(async (req) => {
  await requirePermission(req, "operaciones.ver");
  return { operations: await Operation.listOperations() };
});

// POST /api/operaciones
export const create = handler(async (req) => {
  const viewer = await requirePermission(req, "operaciones.gestionar");
  const body = await parseJson(req, operationSchema);
  const participantIds = [...new Set(body.participantIds)];
  const id = await transaction(async (tx) => {
    const created = await Operation.createOperation(
      {
        title: body.title,
        type: body.type,
        description: body.description,
        location: body.location,
        status: body.status,
        scheduledAt: new Date(body.scheduledAt),
        responsibleId: body.responsibleId,
        vehicleId: body.vehicleId,
        createdById: viewer.userId,
      },
      tx,
    );
    await Operation.setParticipants(created.id, participantIds, tx, false);
    await logAudit(viewer, { action: "operacion.crear", entityType: "operacion", entityId: created.id, summary: `Registró la operación «${body.title}»` }, req, tx);
    return created.id;
  });

  const involved = await userIdsForEmployees([...participantIds, ...(body.responsibleId ? [body.responsibleId] : [])]);
  await notifyUsers(
    involved.filter((u) => u !== viewer.userId),
    { title: "Asignado a una operación", body: `Formas parte de la operación «${body.title}».`, link: "/operaciones", category: "operaciones" },
  );
  queueDiscord("operations", "Nueva operación", `**${body.title}** (${body.type}) · ${new Date(body.scheduledAt).toLocaleString("es-ES")}`, "/operaciones");
  return { id };
});

// PATCH /api/operaciones/[id]
export const update = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "operaciones.gestionar");
  const body = await parseJson(req, operationSchema.partial());
  const current = await Operation.getOperation(id);
  if (!current) throw notFound("Operación no encontrada.");

  await transaction(async (tx) => {
    const { participantIds, scheduledAt, ...rest } = body;
    const values: Operation.OperationUpdate = { ...rest };
    if (scheduledAt) values.scheduledAt = new Date(scheduledAt);
    await Operation.updateOperation(id, values, tx);
    if (participantIds) await Operation.setParticipants(id, participantIds, tx);
    const statusChange = body.status && body.status !== current.status ? ` (estado: ${label(OPERATION_STATUS, current.status)} → ${label(OPERATION_STATUS, body.status)})` : "";
    await logAudit(viewer, { action: "operacion.editar", entityType: "operacion", entityId: id, summary: `Actualizó la operación «${body.title ?? current.title}»${statusChange}` }, req, tx);
  });
  return { ok: true };
});

// DELETE /api/operaciones/[id]
export const remove = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "operaciones.gestionar");
  const current = await Operation.getOperation(id);
  if (!current) throw notFound("Operación no encontrada.");
  await Operation.deleteOperation(id);
  await logAudit(viewer, { action: "operacion.eliminar", entityType: "operacion", entityId: id, summary: `Eliminó la operación «${current.title}»` }, req);
  return { ok: true };
});
