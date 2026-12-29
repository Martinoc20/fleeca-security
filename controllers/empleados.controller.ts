import "server-only";
import { z } from "zod";
import { EMPLOYEE_STATUS, INSTRUCTOR_TYPES, label } from "@/lib/constants";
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
} from "@/controllers/base/http";
import { loadManageableEmployee } from "@/controllers/base/policies";
import { checkPhoto } from "@/controllers/validators/files";
import { canActOnRank } from "@/models/viewer.model";
import * as Employee from "@/models/employee.model";
import * as Account from "@/models/account.model";
import * as Candidate from "@/models/candidate.model";
import { storeFiles } from "@/models/file.model";
import { transaction } from "@/models/db";
import { logAudit } from "@/models/audit.model";
import { notifyUsers, queueDiscord } from "@/models/notification.model";

type P = { id: string };

// GET /api/empleados
export const list = handler(async (req) => {
  await requirePermission(req, "personal.ver");
  return { employees: await Employee.listEmployees() };
});

const createSchema = z.object({
  fullName: zText(80),
  discordUsername: zDiscord,
  rankId: z.coerce.number().int().positive(),
  status: zEnum(EMPLOYEE_STATUS).default("activo"),
  joinedAt: zDate,
  badgeNumber: zOptText(20),
  phone: zOptText(30),
  notes: zOptText(2000),
  linkUserId: z.string().optional().nullable(),
  candidateId: z.string().uuid().optional().nullable(),
});

// POST /api/empleados
export const create = handler(async (req) => {
  const viewer = await requirePermission(req, "personal.crear");
  const body = await parseJson(req, createSchema);
  if (body.candidateId && !viewer.permissions.includes("rrhh.gestionar")) throw forbidden("No tienes permiso para contratar candidatos.");

  const rank = await Employee.getRankById(body.rankId);
  if (!rank) throw badRequest("Rango inválido.");
  if (!canActOnRank(viewer, rank.position)) throw forbidden("No puedes registrar empleados con un rango igual o superior al tuyo.");

  const dup = await Employee.findEmployeeByDiscord(body.discordUsername);
  if (dup) throw conflict(`Ya existe un empleado con el usuario de Discord @${body.discordUsername} (${dup.fullName}).`);

  // Vinculación con una cuenta existente (explícita o por coincidencia exacta de usuario).
  let linkUserId: string | null = null;
  const canLink = viewer.permissions.includes("cuentas.gestionar");
  const wanted = body.linkUserId || null;
  if (wanted && !canLink) throw forbidden("No tienes permiso para vincular cuentas.");
  const candidateAccount = await Account.findUnlinkedAccount({ id: wanted, username: body.discordUsername });
  if (wanted && !candidateAccount) throw badRequest("La cuenta seleccionada no existe o ya está vinculada.");
  if (candidateAccount && canLink && candidateAccount.status === "aprobada") linkUserId = candidateAccount.id;

  const created = await Employee.createEmployee({
    fullName: body.fullName,
    discordUsername: body.discordUsername,
    rankId: rank.id,
    status: body.status,
    joinedAt: body.joinedAt,
    badgeNumber: body.badgeNumber,
    phone: body.phone,
    notes: body.notes,
    userId: linkUserId,
    createdById: viewer.userId,
  });

  if (body.candidateId) await Candidate.markHired(body.candidateId, created.id);

  await logAudit(
    viewer,
    {
      action: "empleado.crear",
      entityType: "empleado",
      entityId: created.id,
      summary: `Registró al empleado ${body.fullName} (@${body.discordUsername}) con rango ${rank.name}${linkUserId ? " y lo vinculó a su cuenta" : ""}`,
      metadata: { rank: rank.name, linkedUserId: linkUserId },
    },
    req,
  );
  if (linkUserId) {
    await notifyUsers([linkUserId], {
      title: "Ficha de empleado vinculada",
      body: `Tu cuenta se vinculó a la ficha de empleado con rango ${rank.name}.`,
      link: `/personal/${created.id}`,
      category: "personal",
    });
  }
  queueDiscord("personnel", "Nuevo integrante", `**${body.fullName}** se incorpora con el rango **${rank.name}**.`, `/personal/${created.id}`);

  return { id: created.id, linked: !!linkUserId };
});

// GET /api/empleados/[id]
export const show = handler<P>(async (req, { id }) => {
  const viewer = await requireViewer(req);
  zUuid.parse(id);
  if (!viewer.permissions.includes("personal.ver") && viewer.employee?.id !== id) throw forbidden();
  const emp = await Employee.getEmployeeDetail(id);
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
    instructorTypes: z.array(z.enum(Object.keys(INSTRUCTOR_TYPES) as [keyof typeof INSTRUCTOR_TYPES & string, ...(keyof typeof INSTRUCTOR_TYPES & string)[]])).max(4),
  })
  .partial();

// PATCH /api/empleados/[id]
export const update = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "personal.ver");
  const body = await parseJson(req, patchSchema);
  const emp = await loadManageableEmployee(viewer, id);

  const infoFields = ["fullName", "discordUsername", "badgeNumber", "phone", "notes", "joinedAt"] as const;
  if (body.instructorTypes !== undefined && !viewer.permissions.includes("academy.gestionar")) throw forbidden("No tienes permiso para administrar instructores.");
  const touchesInfo = infoFields.some((f) => body[f] !== undefined);
  if (touchesInfo && !viewer.permissions.includes("personal.editar")) throw forbidden("No tienes permiso para editar empleados.");
  if (body.rankId !== undefined && body.rankId !== emp.rankId && !viewer.permissions.includes("personal.rangos"))
    throw forbidden("No tienes permiso para cambiar rangos.");
  if (body.status !== undefined && body.status !== emp.status && !viewer.permissions.includes("personal.estados"))
    throw forbidden("No tienes permiso para cambiar estados.");

  const changesToSave: Employee.EmployeeUpdate = {};
  for (const f of infoFields) if (body[f] !== undefined) (changesToSave as Record<string, unknown>)[f] = body[f];
  if (body.instructorTypes !== undefined) changesToSave.instructorTypes = [...new Set(body.instructorTypes)];

  if (body.discordUsername && body.discordUsername !== emp.discordUsername) {
    if (await Employee.findEmployeeByDiscord(body.discordUsername, id)) throw conflict("Otro empleado ya usa ese usuario de Discord.");
  }

  let newRankName: string | null = null;
  if (body.rankId !== undefined && body.rankId !== emp.rankId) {
    const rank = await Employee.getRankById(body.rankId);
    if (!rank) throw badRequest("Rango inválido.");
    if (!canActOnRank(viewer, rank.position)) throw forbidden("No puedes asignar un rango igual o superior al tuyo.");
    changesToSave.rankId = rank.id;
    newRankName = rank.name;
  }
  if (body.status !== undefined && body.status !== emp.status) {
    changesToSave.status = body.status;
    changesToSave.statusRequestId = null; // cambio manual: deja de depender de una solicitud
  }

  if (Object.keys(changesToSave).length === 0) return { ok: true };
  await Employee.updateEmployee(id, changesToSave);

  const changes: string[] = [];
  if (newRankName) changes.push(`rango ${emp.rankName} → ${newRankName}`);
  if (changesToSave.status) changes.push(`estado ${label(EMPLOYEE_STATUS, emp.status)} → ${label(EMPLOYEE_STATUS, changesToSave.status)}`);
  if (touchesInfo) changes.push("datos de la ficha");
  if (body.instructorTypes !== undefined) changes.push("especialidades de instructor");

  if (newRankName) {
    await logAudit(viewer, { action: "empleado.rango", entityType: "empleado", entityId: id, summary: `Cambió el rango de ${emp.fullName}: ${emp.rankName} → ${newRankName}`, metadata: { from: emp.rankName, to: newRankName } }, req);
    await notifyUsers([emp.userId], { title: "Cambio de rango", body: `Tu rango ahora es ${newRankName}.`, link: `/personal/${id}`, category: "personal" });
    queueDiscord("personnel", "Cambio de rango", `**${emp.fullName}**: ${emp.rankName} → **${newRankName}**`, `/personal/${id}`);
  }
  if (changesToSave.status) {
    await logAudit(viewer, { action: "empleado.estado", entityType: "empleado", entityId: id, summary: `Cambió el estado de ${emp.fullName}: ${label(EMPLOYEE_STATUS, emp.status)} → ${label(EMPLOYEE_STATUS, changesToSave.status)}` }, req);
    await notifyUsers([emp.userId], { title: "Cambio de estado laboral", body: `Tu estado ahora es ${label(EMPLOYEE_STATUS, changesToSave.status)}.`, link: `/personal/${id}`, category: "personal" });
  }
  if (body.instructorTypes !== undefined) {
    await logAudit(viewer, { action: "academy.instructor_roles", entityType: "empleado", entityId: id, summary: `Actualizó las especialidades de instructor de ${emp.fullName}`, metadata: { instructorTypes: body.instructorTypes } }, req);
  }
  if (touchesInfo) {
    await logAudit(viewer, { action: "empleado.editar", entityType: "empleado", entityId: id, summary: `Editó la ficha de ${emp.fullName}`, metadata: { fields: infoFields.filter((f) => body[f] !== undefined) } }, req);
  }
  return { ok: true, changes };
});

// DELETE /api/empleados/[id]
export const remove = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "personal.eliminar");
  const emp = await loadManageableEmployee(viewer, id);
  const photoFileId = await Employee.getEmployeePhotoId(id);
  await transaction(async (tx) => {
    await Employee.deleteEmployee(id, photoFileId, tx);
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

// ---------- Fotografía: /api/empleados/[id]/foto ----------

async function authorizePhoto(req: Request, id: string) {
  zUuid.parse(id);
  const viewer = await requireViewer(req);
  const isSelf = viewer.employee?.id === id;
  if (!isSelf && !viewer.permissions.includes("personal.editar")) throw forbidden();
  const emp = await loadManageableEmployee(viewer, id, { allowSelf: true });
  return { viewer, emp };
}

export const uploadPhoto = handler<P>(async (req, { id }) => {
  const { viewer, emp } = await authorizePhoto(req, id);
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw badRequest("Adjunta una imagen.");
  const checked = await checkPhoto(file);

  const current = await Employee.getEmployeePhotoId(id);
  const fileId = await transaction(async (tx) => {
    const [stored] = await storeFiles([checked], "foto", viewer.userId, tx);
    await Employee.replaceEmployeePhoto(id, stored.id, current, tx);
    await logAudit(viewer, { action: "empleado.foto", entityType: "empleado", entityId: id, summary: `Actualizó la fotografía de ${emp.fullName}` }, req, tx);
    return stored.id;
  });
  return { ok: true, fileId };
});

export const deletePhoto = handler<P>(async (req, { id }) => {
  const { viewer, emp } = await authorizePhoto(req, id);
  const current = await Employee.getEmployeePhotoId(id);
  if (current) {
    await transaction(async (tx) => {
      await Employee.replaceEmployeePhoto(id, null, current, tx);
      await logAudit(viewer, { action: "empleado.foto", entityType: "empleado", entityId: id, summary: `Eliminó la fotografía de ${emp.fullName}` }, req, tx);
    });
  }
  return { ok: true };
});
