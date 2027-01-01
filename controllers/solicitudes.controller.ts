import "server-only";
import { z } from "zod";
import { REQUEST_TYPES, label } from "@/lib/constants";
import { badRequest, conflict, forbidden, handler, notFound, parseJson, requireViewer, zDate, zEnum, zOptDate, zOptText, zText, zUuid } from "@/controllers/base/http";
import { checkAttachments } from "@/controllers/validators/files";
import { canActOnRank, type Viewer } from "@/models/viewer.model";
import * as Request from "@/models/request.model";
import { storeFiles } from "@/models/file.model";
import { syncEmployeeStatuses } from "@/models/employee.model";
import { transaction } from "@/models/db";
import { logAudit } from "@/models/audit.model";
import { notifyPermission, notifyUsers, queueDiscord } from "@/models/notification.model";

type P = { id: string };

// GET /api/solicitudes?scope=mias|todas
export const list = handler(async (req) => {
  const viewer = await requireViewer(req);
  const scope = new URL(req.url).searchParams.get("scope") ?? "mias";
  if (scope === "todas" && !viewer.permissions.includes("solicitudes.revisar")) throw forbidden();
  if (scope !== "todas" && !viewer.employee) return { requests: [] };
  const rows = await Request.listRequests(scope === "todas" ? {} : { employeeId: viewer.employee!.id });
  return { requests: rows };
});

const fieldsSchema = z
  .object({
    type: zEnum(REQUEST_TYPES),
    reason: zText(120),
    description: zText(4000),
    startDate: zDate,
    endDate: zOptDate,
  })
  .superRefine((v, ctx) => {
    if (v.type === "ausencia" && !v.endDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "La ausencia requiere fecha de finalización." });
    if (v.endDate && v.endDate < v.startDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "La fecha de finalización no puede ser anterior al inicio." });
  });

// POST /api/solicitudes (multipart: campos + adjuntos)
export const create = handler(async (req) => {
  const viewer = await requireViewer(req);
  if (!viewer.employee) throw forbidden("Tu cuenta no está vinculada a una ficha de empleado.");
  const employeeId = viewer.employee.id;
  const form = await req.formData().catch(() => null);
  if (!form) throw badRequest("Formulario inválido.");
  const fields = fieldsSchema.parse({
    type: form.get("type"),
    reason: form.get("reason"),
    description: form.get("description"),
    startDate: form.get("startDate"),
    endDate: form.get("endDate") || null,
  });
  const attachments = await checkAttachments(form.getAll("files").filter((f): f is File => f instanceof File));

  // Evita solicitudes solapadas pendientes o aprobadas.
  if (await Request.hasOverlap(employeeId, fields.startDate, fields.endDate)) throw conflict("Ya tienes una solicitud pendiente o aprobada que coincide con esas fechas.");

  const id = await transaction(async (tx) => {
    const stored = await storeFiles(attachments, "adjunto", viewer.userId, tx);
    const created = await Request.createRequest({ ...fields, employeeId, createdById: viewer.userId }, stored.map((f) => f.id), tx);
    await Request.addRequestEvent({ requestId: created.id, action: "creada", note: null, actorUserId: viewer.userId, actorName: viewer.name }, tx);
    await logAudit(viewer, { action: "solicitud.crear", entityType: "solicitud", entityId: created.id, summary: `Solicitó ${label(REQUEST_TYPES, fields.type).toLowerCase()} (${fields.startDate}${fields.endDate ? ` a ${fields.endDate}` : ""})`, metadata: { attachments: stored.length } }, req, tx);
    return created.id;
  });

  await notifyPermission(
    "solicitudes.revisar",
    { title: "Nueva solicitud recibida", body: `${viewer.name} solicita ${label(REQUEST_TYPES, fields.type).toLowerCase()}: ${fields.reason}`, link: `/recursos?solicitud=${id}`, category: "solicitudes" },
    viewer.userId,
  );
  queueDiscord("requests", "Nueva solicitud", `**${viewer.name}** solicita **${label(REQUEST_TYPES, fields.type)}** desde ${fields.startDate}${fields.endDate ? ` hasta ${fields.endDate}` : ""}.`, "/recursos");
  return { id };
});

async function loadRequest(viewer: Viewer, id: string) {
  zUuid.parse(id);
  const row = await Request.getRequestWithEmployee(id);
  if (!row) throw notFound("Solicitud no encontrada.");
  const isOwner = viewer.employee?.id === row.request.employeeId;
  const isReviewer = viewer.permissions.includes("solicitudes.revisar");
  if (!isOwner && !isReviewer) throw forbidden();
  return { ...row, isOwner, isReviewer };
}

// GET /api/solicitudes/[id] — detalle, adjuntos e historial.
export const show = handler<P>(async (req, { id }) => {
  const viewer = await requireViewer(req);
  const row = await loadRequest(viewer, id);
  const [attachments, events] = await Promise.all([Request.listRequestAttachments(id), Request.listRequestEvents(id)]);
  return {
    request: { ...row.request, employeeName: row.employeeName, rankName: row.rankName },
    attachments,
    events,
    canReview: row.isReviewer && !row.isOwner && canActOnRank(viewer, row.rankPosition),
    canCancel: row.isOwner && row.request.status === "pendiente",
  };
});

const actionSchema = z.object({
  action: z.enum(["aprobar", "rechazar", "cancelar", "observacion"]),
  note: zOptText(2000),
});

// PATCH /api/solicitudes/[id] — aprobar, rechazar (o revocar), observación o cancelar.
export const act = handler<P>(async (req, { id }) => {
  const viewer = await requireViewer(req);
  const body = await parseJson(req, actionSchema);
  const row = await loadRequest(viewer, id);
  const r = row.request;
  const typeLabel = label(REQUEST_TYPES, r.type).toLowerCase();

  if (body.action === "cancelar") {
    if (!row.isOwner) throw forbidden("Solo quien creó la solicitud puede cancelarla.");
    if (r.status !== "pendiente") throw badRequest("Solo se pueden cancelar solicitudes pendientes.");
    await transaction(async (tx) => {
      await Request.setRequestStatus(id, "cancelada", null, tx);
      await Request.addRequestEvent({ requestId: id, action: "cancelada", note: body.note, actorUserId: viewer.userId, actorName: viewer.name }, tx);
      await logAudit(viewer, { action: "solicitud.cancelar", entityType: "solicitud", entityId: id, summary: `Canceló su solicitud de ${typeLabel}` }, req, tx);
    });
    return { ok: true };
  }

  // Acciones de revisión
  if (!row.isReviewer) throw forbidden();
  if (row.isOwner && !viewer.isSuperAdmin) throw forbidden("No puedes revisar tus propias solicitudes.");
  if (!canActOnRank(viewer, row.rankPosition)) throw forbidden("Solo puedes revisar solicitudes de personal de rango inferior.");

  if (body.action === "observacion") {
    if (!body.note) throw badRequest("Escribe la observación.");
    await Request.addRequestEvent({ requestId: id, action: "observacion", note: body.note, actorUserId: viewer.userId, actorName: viewer.name });
    await notifyUsers([row.employeeUserId], { title: "Observación en tu solicitud", body: body.note, link: `/recursos?solicitud=${id}`, category: "solicitudes" });
    return { ok: true };
  }

  if (r.status !== "pendiente" && !(body.action === "rechazar" && r.status === "aprobada")) {
    throw badRequest("Esta solicitud ya fue resuelta.");
  }
  const status = body.action === "aprobar" ? "aprobada" : "rechazada";
  await transaction(async (tx) => {
    await Request.setRequestStatus(id, status, { note: body.note, reviewerId: viewer.userId }, tx);
    await Request.addRequestEvent({ requestId: id, action: status, note: body.note, actorUserId: viewer.userId, actorName: viewer.name }, tx);
    await logAudit(
      viewer,
      {
        action: `solicitud.${body.action}`,
        entityType: "solicitud",
        entityId: id,
        summary: `${status === "aprobada" ? "Aprobó" : "Rechazó"} la solicitud de ${typeLabel} de ${row.employeeName}${body.note ? `: ${body.note}` : ""}`,
      },
      req,
      tx,
    );
  });
  await syncEmployeeStatuses();
  await notifyUsers([row.employeeUserId], {
    title: status === "aprobada" ? "Solicitud aprobada" : "Solicitud rechazada",
    body: `Tu solicitud de ${typeLabel} fue ${status}.${body.note ? ` Observación: ${body.note}` : ""}`,
    link: `/recursos?solicitud=${id}`,
    category: "solicitudes",
  });
  queueDiscord("requests", `Solicitud ${status}`, `La solicitud de **${typeLabel}** de **${row.employeeName}** fue **${status}**.`, "/recursos");
  return { ok: true };
});
