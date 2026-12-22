import { z } from "zod";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { employees, files } from "@/lib/db/schema";
import { EMPLOYEE_STATUS, label } from "@/lib/constants";
import {
  badRequest,
  conflict,
  forbidden,
  handler,
  notFound,
  parseJson,
  requirePermission,
  requireViewer,
  zDate,
  zDiscord,
  zEnum,
  zOptText,
  zText,
  zUuid,
} from "@/lib/server/http";
import { canActOnRank } from "@/lib/server/viewer";
import { getRankById, loadManageableEmployee } from "@/lib/server/employees";
import { logAudit } from "@/lib/server/audit";
import { notifyUsers, queueDiscord } from "@/lib/server/notify";

type P = { id: string };

export const GET = handler<P>(async (req, { id }) => {
  const viewer = await requireViewer(req);
  zUuid.parse(id);
  if (!viewer.permissions.includes("personal.ver") && viewer.employee?.id !== id) throw forbidden();
  const emp = await db.query.employees.findFirst({
    where: eq(employees.id, id),
    with: { rank: true, user: { columns: { id: true, username: true, accountStatus: true } } },
  });
  if (!emp) throw notFound("Empleado no encontrado.");
  return { employee: emp };
});

const patchSchema = z
  .object({
    fullName: zText(80),
    discordUsername: zDiscord,
    badgeNumber: zOptText(20),
    phone: zOptText(30),
    notes: zOptText(2000),
    joinedAt: zDate,
    rankId: z.coerce.number().int().positive(),
    status: zEnum(EMPLOYEE_STATUS),
  })
  .partial();

export const PATCH = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "personal.ver");
  const body = await parseJson(req, patchSchema);
  const emp = await loadManageableEmployee(viewer, id);

  const infoFields = ["fullName", "discordUsername", "badgeNumber", "phone", "notes", "joinedAt"] as const;
  const touchesInfo = infoFields.some((f) => body[f] !== undefined);
  if (touchesInfo && !viewer.permissions.includes("personal.editar")) throw forbidden("No tienes permiso para editar empleados.");
  if (body.rankId !== undefined && body.rankId !== emp.rankId && !viewer.permissions.includes("personal.rangos"))
    throw forbidden("No tienes permiso para cambiar rangos.");
  if (body.status !== undefined && body.status !== emp.status && !viewer.permissions.includes("personal.estados"))
    throw forbidden("No tienes permiso para cambiar estados.");

  const update: Partial<typeof employees.$inferInsert> = {};
  for (const f of infoFields) if (body[f] !== undefined) (update as Record<string, unknown>)[f] = body[f];

  if (body.discordUsername && body.discordUsername !== emp.discordUsername) {
    const [dup] = await db
      .select({ id: employees.id })
      .from(employees)
      .where(and(eq(employees.discordUsername, body.discordUsername), ne(employees.id, id)))
      .limit(1);
    if (dup) throw conflict("Otro empleado ya usa ese usuario de Discord.");
  }

  let newRankName: string | null = null;
  if (body.rankId !== undefined && body.rankId !== emp.rankId) {
    const rank = await getRankById(body.rankId);
    if (!rank) throw badRequest("Rango inválido.");
    if (!canActOnRank(viewer, rank.position)) throw forbidden("No puedes asignar un rango igual o superior al tuyo.");
    update.rankId = rank.id;
    newRankName = rank.name;
  }
  if (body.status !== undefined && body.status !== emp.status) {
    update.status = body.status;
    update.statusRequestId = null; // cambio manual: deja de depender de una solicitud
  }

  if (Object.keys(update).length === 0) return { ok: true };
  await db.update(employees).set(update).where(eq(employees.id, id));

  const changes: string[] = [];
  if (newRankName) changes.push(`rango ${emp.rankName} → ${newRankName}`);
  if (update.status) changes.push(`estado ${label(EMPLOYEE_STATUS, emp.status)} → ${label(EMPLOYEE_STATUS, update.status)}`);
  if (touchesInfo) changes.push("datos de la ficha");

  if (newRankName) {
    await logAudit(viewer, { action: "empleado.rango", entityType: "empleado", entityId: id, summary: `Cambió el rango de ${emp.fullName}: ${emp.rankName} → ${newRankName}`, metadata: { from: emp.rankName, to: newRankName } }, req);
    await notifyUsers([emp.userId], { title: "Cambio de rango", body: `Tu rango ahora es ${newRankName}.`, link: `/personal/${id}`, category: "personal" });
    queueDiscord("personnel", "Cambio de rango", `**${emp.fullName}**: ${emp.rankName} → **${newRankName}**`, `/personal/${id}`);
  }
  if (update.status) {
    await logAudit(viewer, { action: "empleado.estado", entityType: "empleado", entityId: id, summary: `Cambió el estado de ${emp.fullName}: ${label(EMPLOYEE_STATUS, emp.status)} → ${label(EMPLOYEE_STATUS, update.status)}` }, req);
    await notifyUsers([emp.userId], { title: "Cambio de estado laboral", body: `Tu estado ahora es ${label(EMPLOYEE_STATUS, update.status)}.`, link: `/personal/${id}`, category: "personal" });
  }
  if (touchesInfo) {
    await logAudit(viewer, { action: "empleado.editar", entityType: "empleado", entityId: id, summary: `Editó la ficha de ${emp.fullName}`, metadata: { fields: infoFields.filter((f) => body[f] !== undefined) } }, req);
  }
  return { ok: true, changes };
});

export const DELETE = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "personal.eliminar");
  const emp = await loadManageableEmployee(viewer, id);
  const [row] = await db.select({ photoFileId: employees.photoFileId }).from(employees).where(eq(employees.id, id)).limit(1);
  await db.transaction(async (tx) => {
    await tx.delete(employees).where(eq(employees.id, id));
    if (row?.photoFileId) await tx.delete(files).where(eq(files.id, row.photoFileId));
    await logAudit(
      viewer,
      {
        action: "empleado.eliminar",
        entityType: "empleado",
        entityId: id,
        summary: `Eliminó la ficha de ${emp.fullName} (@${emp.discordUsername}, ${emp.rankName})`,
        metadata: { snapshot: emp },
      },
      req,
      tx,
    );
  });
  return { ok: true };
});
