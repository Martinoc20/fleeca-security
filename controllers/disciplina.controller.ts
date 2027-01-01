import "server-only";
import { DISCIPLINE_STATUS, DISCIPLINE_TYPES, label } from "@/lib/constants";
import { forbidden, handler, notFound, parseJson, requirePermission, zUuid } from "@/controllers/base/http";
import { loadManageableEmployee } from "@/controllers/base/policies";
import { disciplineSchema } from "@/controllers/validators/schemas";
import type { Viewer } from "@/models/viewer.model";
import * as Discipline from "@/models/discipline.model";
import { logAudit } from "@/models/audit.model";
import { notifyUsers } from "@/models/notification.model";

type P = { id: string };

// GET /api/disciplina
export const list = handler(async (req) => {
  await requirePermission(req, "disciplina.ver");
  return { records: await Discipline.listRecords() };
});

// POST /api/disciplina
export const create = handler(async (req) => {
  const viewer = await requirePermission(req, "disciplina.ver", "disciplina.gestionar");
  const body = await parseJson(req, disciplineSchema);
  const emp = await loadManageableEmployee(viewer, body.employeeId);
  const created = await Discipline.createRecord({
    ...body,
    employeeName: emp.fullName,
    responsibleUserId: viewer.userId,
    responsibleName: viewer.name,
  });
  await logAudit(
    viewer,
    {
      action: "disciplina.crear",
      entityType: "disciplina",
      entityId: created.id,
      summary: `Registró ${label(DISCIPLINE_TYPES, body.type).toLowerCase()} para ${emp.fullName}: ${body.title}`,
    },
    req,
  );
  await notifyUsers([emp.userId], {
    title: "Nuevo registro disciplinario",
    body: `Se registró una novedad (${label(DISCIPLINE_TYPES, body.type)}) en tu historial: ${body.title}.`,
    link: `/personal/${emp.id}`,
    category: "disciplina",
  });
  return { id: created.id };
});

async function loadRecord(viewer: Viewer, id: string) {
  zUuid.parse(id);
  const rec = await Discipline.getRecord(id);
  if (!rec) throw notFound("Registro no encontrado.");
  if (rec.employeeId) await loadManageableEmployee(viewer, rec.employeeId);
  else if (!viewer.isSuperAdmin && viewer.employee?.rankPosition !== 1) throw forbidden("Solo la Cúpula puede modificar registros de fichas eliminadas.");
  return rec;
}

// PATCH /api/disciplina/[id]
export const update = handler<P>(async (req, { id }) => {
  const viewer = await requirePermission(req, "disciplina.ver", "disciplina.gestionar");
  const rec = await loadRecord(viewer, id);
  const body = await parseJson(req, disciplineSchema.omit({ employeeId: true }).partial());
  await Discipline.updateRecord(id, body);
  const statusPart = body.status && body.status !== rec.status ? ` (estado: ${label(DISCIPLINE_STATUS, rec.status)} → ${label(DISCIPLINE_STATUS, body.status)})` : "";
  await logAudit(viewer, { action: "disciplina.editar", entityType: "disciplina", entityId: id, summary: `Actualizó el registro «${rec.title}» de ${rec.employeeName}${statusPart}` }, req);
  return { ok: true };
});

// DELETE /api/disciplina/[id]
export const remove = handler<P>(async (req, { id }) => {
  const viewer = await requirePermission(req, "disciplina.ver", "disciplina.gestionar");
  const rec = await loadRecord(viewer, id);
  await Discipline.deleteRecord(id);
  await logAudit(viewer, { action: "disciplina.eliminar", entityType: "disciplina", entityId: id, summary: `Eliminó el registro «${rec.title}» de ${rec.employeeName}`, metadata: { snapshot: { ...rec } } }, req);
  return { ok: true };
});
