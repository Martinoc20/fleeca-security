import { z } from "zod";
import { and, desc, eq, gte, inArray, lte, or, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { employeeRequestEvents, employeeRequestFiles, employeeRequests, employees, ranks } from "@/lib/db/schema";
import { REQUEST_TYPES, label } from "@/lib/constants";
import { badRequest, conflict, forbidden, handler, requireViewer, zDate, zEnum, zOptDate, zText } from "@/lib/server/http";
import { checkAttachments, storeFiles } from "@/lib/server/files";
import { logAudit } from "@/lib/server/audit";
import { notifyPermission, queueDiscord } from "@/lib/server/notify";

export const GET = handler(async (req) => {
  const viewer = await requireViewer(req);
  const scope = new URL(req.url).searchParams.get("scope") ?? "mias";
  if (scope === "todas" && !viewer.permissions.includes("solicitudes.revisar")) throw forbidden();
  if (scope !== "todas" && !viewer.employee) return { requests: [] };
  const rows = await db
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
    })
    .from(employeeRequests)
    .innerJoin(employees, eq(employees.id, employeeRequests.employeeId))
    .innerJoin(ranks, eq(ranks.id, employees.rankId))
    .where(scope === "todas" ? undefined : eq(employeeRequests.employeeId, viewer.employee!.id))
    .orderBy(desc(employeeRequests.createdAt));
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

export const POST = handler(async (req) => {
  const viewer = await requireViewer(req);
  if (!viewer.employee) throw forbidden("Tu cuenta no está vinculada a una ficha de empleado.");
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
  const end = fields.endDate ?? "9999-12-31";
  const [overlap] = await db
    .select({ id: employeeRequests.id })
    .from(employeeRequests)
    .where(
      and(
        eq(employeeRequests.employeeId, viewer.employee.id),
        inArray(employeeRequests.status, ["pendiente", "aprobada"]),
        lte(employeeRequests.startDate, end),
        or(isNull(employeeRequests.endDate), gte(employeeRequests.endDate, fields.startDate)),
      ),
    )
    .limit(1);
  if (overlap) throw conflict("Ya tienes una solicitud pendiente o aprobada que coincide con esas fechas.");

  const id = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(employeeRequests)
      .values({ ...fields, employeeId: viewer.employee!.id, createdById: viewer.userId })
      .returning({ id: employeeRequests.id });
    const stored = await storeFiles(attachments, "adjunto", viewer.userId, tx);
    if (stored.length) await tx.insert(employeeRequestFiles).values(stored.map((f) => ({ requestId: created.id, fileId: f.id })));
    await tx.insert(employeeRequestEvents).values({ requestId: created.id, action: "creada", note: null, actorUserId: viewer.userId, actorName: viewer.name });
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
