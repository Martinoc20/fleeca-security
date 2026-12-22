import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { disciplineRecords } from "@/lib/db/schema";
import { DISCIPLINE_STATUS, label } from "@/lib/constants";
import { forbidden, handler, notFound, parseJson, requirePermission, zUuid } from "@/lib/server/http";
import { disciplineSchema } from "@/lib/server/schemas";
import { loadManageableEmployee } from "@/lib/server/employees";
import { logAudit } from "@/lib/server/audit";
import type { Viewer } from "@/lib/server/viewer";

type P = { id: string };

async function loadRecord(viewer: Viewer, id: string) {
  zUuid.parse(id);
  const [rec] = await db.select().from(disciplineRecords).where(eq(disciplineRecords.id, id)).limit(1);
  if (!rec) throw notFound("Registro no encontrado.");
  if (rec.employeeId) await loadManageableEmployee(viewer, rec.employeeId);
  else if (!viewer.isSuperAdmin && viewer.employee?.rankPosition !== 1) throw forbidden("Solo la Cúpula puede modificar registros de fichas eliminadas.");
  return rec;
}

export const PATCH = handler<P>(async (req, { id }) => {
  const viewer = await requirePermission(req, "disciplina.ver", "disciplina.gestionar");
  const rec = await loadRecord(viewer, id);
  const body = await parseJson(req, disciplineSchema.omit({ employeeId: true }).partial());
  await db.update(disciplineRecords).set(body).where(eq(disciplineRecords.id, id));
  const statusPart = body.status && body.status !== rec.status ? ` (estado: ${label(DISCIPLINE_STATUS, rec.status)} → ${label(DISCIPLINE_STATUS, body.status)})` : "";
  await logAudit(viewer, { action: "disciplina.editar", entityType: "disciplina", entityId: id, summary: `Actualizó el registro «${rec.title}» de ${rec.employeeName}${statusPart}` }, req);
  return { ok: true };
});

export const DELETE = handler<P>(async (req, { id }) => {
  const viewer = await requirePermission(req, "disciplina.ver", "disciplina.gestionar");
  const rec = await loadRecord(viewer, id);
  await db.delete(disciplineRecords).where(eq(disciplineRecords.id, id));
  await logAudit(viewer, { action: "disciplina.eliminar", entityType: "disciplina", entityId: id, summary: `Eliminó el registro «${rec.title}» de ${rec.employeeName}`, metadata: { snapshot: { ...rec } } }, req);
  return { ok: true };
});
