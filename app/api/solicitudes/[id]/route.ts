import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { employeeRequestEvents, employeeRequestFiles, employeeRequests, employees, files, ranks } from "@/lib/db/schema";
import { REQUEST_TYPES, label } from "@/lib/constants";
import { badRequest, forbidden, handler, notFound, parseJson, requireViewer, zOptText, zUuid } from "@/lib/server/http";
import { canActOnRank, type Viewer } from "@/lib/server/viewer";
import { syncEmployeeStatuses } from "@/lib/server/employees";
import { logAudit } from "@/lib/server/audit";
import { notifyUsers, queueDiscord } from "@/lib/server/notify";

type P = { id: string };

async function loadRequest(viewer: Viewer, id: string) {
  zUuid.parse(id);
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
  if (!row) throw notFound("Solicitud no encontrada.");
  const isOwner = viewer.employee?.id === row.request.employeeId;
  const isReviewer = viewer.permissions.includes("solicitudes.revisar");
  if (!isOwner && !isReviewer) throw forbidden();
  return { ...row, isOwner, isReviewer };
}

export const GET = handler<P>(async (req, { id }) => {
  const viewer = await requireViewer(req);
  const row = await loadRequest(viewer, id);
  const [attachments, events] = await Promise.all([
    db
      .select({ id: files.id, name: files.name, mimeType: files.mimeType, size: files.size })
      .from(employeeRequestFiles)
      .innerJoin(files, eq(files.id, employeeRequestFiles.fileId))
      .where(eq(employeeRequestFiles.requestId, id)),
    db.select().from(employeeRequestEvents).where(eq(employeeRequestEvents.requestId, id)).orderBy(asc(employeeRequestEvents.createdAt)),
  ]);
  return {
    request: { ...row.request, employeeName: row.employeeName, rankName: row.rankName },
    attachments,
    events,
    canReview: row.isReviewer && !row.isOwner && canActOnRank(viewer, row.rankPosition),
    canCancel: row.isOwner && row.request.status === "pendiente",
  };
});

const schema = z.object({
  action: z.enum(["aprobar", "rechazar", "cancelar", "observacion"]),
  note: zOptText(2000),
});

export const PATCH = handler<P>(async (req, { id }) => {
  const viewer = await requireViewer(req);
  const body = await parseJson(req, schema);
  const row = await loadRequest(viewer, id);
  const r = row.request;
  const typeLabel = label(REQUEST_TYPES, r.type).toLowerCase();

  if (body.action === "cancelar") {
    if (!row.isOwner) throw forbidden("Solo quien creó la solicitud puede cancelarla.");
    if (r.status !== "pendiente") throw badRequest("Solo se pueden cancelar solicitudes pendientes.");
    await db.transaction(async (tx) => {
      await tx.update(employeeRequests).set({ status: "cancelada" }).where(eq(employeeRequests.id, id));
      await tx.insert(employeeRequestEvents).values({ requestId: id, action: "cancelada", note: body.note, actorUserId: viewer.userId, actorName: viewer.name });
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
    await db.insert(employeeRequestEvents).values({ requestId: id, action: "observacion", note: body.note, actorUserId: viewer.userId, actorName: viewer.name });
    await notifyUsers([row.employeeUserId], { title: "Observación en tu solicitud", body: body.note, link: `/recursos?solicitud=${id}`, category: "solicitudes" });
    return { ok: true };
  }

  if (r.status !== "pendiente" && !(body.action === "rechazar" && r.status === "aprobada")) {
    throw badRequest("Esta solicitud ya fue resuelta.");
  }
  const status = body.action === "aprobar" ? "aprobada" : "rechazada";
  await db.transaction(async (tx) => {
    await tx
      .update(employeeRequests)
      .set({ status, reviewNote: body.note, reviewedById: viewer.userId, reviewedAt: new Date() })
      .where(eq(employeeRequests.id, id));
    await tx.insert(employeeRequestEvents).values({ requestId: id, action: status, note: body.note, actorUserId: viewer.userId, actorName: viewer.name });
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
