import "server-only";
import { z } from "zod";
import { ACCOUNT_STATUS, label } from "@/lib/constants";
import { badRequest, conflict, forbidden, handler, notFound, parseJson, requirePermission, zDate, zOptText, zText } from "@/controllers/base/http";
import { canActOnRank, type Viewer } from "@/models/viewer.model";
import * as Account from "@/models/account.model";
import * as Employee from "@/models/employee.model";
import { transaction } from "@/models/db";
import { logAudit } from "@/models/audit.model";
import { notifyUsers, queueDiscord } from "@/models/notification.model";

type P = { id: string };

// GET /api/cuentas
export const list = handler(async (req) => {
  await requirePermission(req, "cuentas.gestionar");
  return { accounts: await Account.listAccounts() };
});

// GET /api/cuentas/[id] — fichas sin cuenta para el selector de vinculación.
export const unlinkedEmployees = handler<P>(async (req) => {
  await requirePermission(req, "cuentas.gestionar");
  return { unlinked: await Employee.listUnlinkedEmployees() };
});

const reviewSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("aprobar"),
    note: zOptText(500),
    employeeId: z.string().uuid().optional().nullable(),
    createEmployee: z
      .object({ fullName: zText(80), rankId: z.coerce.number().int().positive(), joinedAt: zDate })
      .optional()
      .nullable(),
  }),
  z.object({ action: z.literal("rechazar"), note: zOptText(500) }),
  z.object({ action: z.literal("suspender"), note: zOptText(500) }),
  z.object({ action: z.literal("reactivar"), note: zOptText(500) }),
  z.object({ action: z.literal("vincular"), employeeId: z.string().uuid() }),
  z.object({ action: z.literal("desvincular") }),
]);

async function assertCanManageAccount(viewer: Viewer, target: { id: string; isSuperAdmin: boolean }) {
  if (target.id === viewer.userId) throw forbidden("No puedes gestionar tu propia cuenta.");
  if (target.isSuperAdmin && !viewer.isSuperAdmin) throw forbidden("No puedes gestionar la cuenta del administrador principal.");
  const position = await Employee.rankPositionForUser(target.id);
  if (position !== null && !canActOnRank(viewer, position)) throw forbidden("La cuenta pertenece a un rango igual o superior al tuyo.");
}

async function linkEmployee(viewer: Viewer, userId: string, employeeId: string) {
  const emp = await Employee.getEmployeeWithRank(employeeId);
  if (!emp) throw notFound("Empleado no encontrado.");
  if (emp.userId && emp.userId !== userId) throw conflict("Ese empleado ya está vinculado a otra cuenta.");
  if (!canActOnRank(viewer, emp.rankPosition)) throw forbidden("No puedes vincular cuentas a empleados de rango igual o superior al tuyo.");
  const already = await Employee.findEmployeeByUser(userId);
  if (already && already.id !== employeeId) throw conflict("La cuenta ya está vinculada a otra ficha. Desvincúlala primero.");
  await Employee.linkEmployeeToUser(employeeId, userId);
  return emp;
}

// PATCH /api/cuentas/[id] — aprobar, rechazar, suspender, reactivar, vincular o desvincular.
export const review = handler<P>(async (req, { id }) => {
  const viewer = await requirePermission(req, "cuentas.gestionar");
  const body = await parseJson(req, reviewSchema);
  const target = await Account.getAccount(id);
  if (!target) throw notFound("Cuenta no encontrada.");
  await assertCanManageAccount(viewer, target);
  const who = `${target.name} (@${target.username})`;

  switch (body.action) {
    case "aprobar": {
      let linkedEmployeeId: string | null = null;
      if (body.employeeId) {
        linkedEmployeeId = (await linkEmployee(viewer, target.id, body.employeeId)).id;
      } else if (body.createEmployee) {
        if (!viewer.permissions.includes("personal.crear")) throw forbidden("No tienes permiso para registrar empleados.");
        const rank = await Employee.getRankById(body.createEmployee.rankId);
        if (!rank) throw badRequest("Rango inválido.");
        if (!canActOnRank(viewer, rank.position)) throw forbidden("No puedes asignar un rango igual o superior al tuyo.");
        const uname = target.username ?? "";
        // Evita duplicados: si ya existe una ficha con ese usuario de Discord, se vincula en lugar de crear otra.
        const existing = await Employee.findEmployeeByDiscord(uname);
        if (existing) {
          if (existing.userId && existing.userId !== target.id) throw conflict("Ya existe una ficha con ese usuario de Discord vinculada a otra cuenta.");
          linkedEmployeeId = (await linkEmployee(viewer, target.id, existing.id)).id;
        } else {
          const created = await Employee.createEmployee({
            fullName: body.createEmployee.fullName,
            discordUsername: uname,
            rankId: rank.id,
            joinedAt: body.createEmployee.joinedAt,
            userId: target.id,
            createdById: viewer.userId,
          });
          linkedEmployeeId = created.id;
          await logAudit(viewer, { action: "empleado.crear", entityType: "empleado", entityId: created.id, summary: `Registró al empleado ${body.createEmployee.fullName} (@${uname}) con rango ${rank.name} al aprobar su cuenta` }, req);
        }
      }
      await Account.setAccountStatus(target.id, "aprobada", viewer.userId, body.note);
      await logAudit(viewer, { action: "cuenta.aprobar", entityType: "cuenta", entityId: target.id, summary: `Aprobó la cuenta de ${who}${linkedEmployeeId ? " y la vinculó a su ficha" : ""}`, metadata: { employeeId: linkedEmployeeId } }, req);
      await notifyUsers([target.id], { title: "Cuenta aprobada", body: "Tu cuenta fue aprobada. Ya puedes acceder a la plataforma.", link: "/", category: "cuentas" });
      queueDiscord("accounts", "Cuenta aprobada", `La cuenta de **${who}** fue aprobada.`);
      return { ok: true, employeeId: linkedEmployeeId };
    }
    case "rechazar":
    case "suspender": {
      const status = body.action === "rechazar" ? "rechazada" : "suspendida";
      await transaction(async (tx) => {
        await Account.setAccountStatus(target.id, status, viewer.userId, body.note, tx);
        await Account.revokeSessions(target.id, tx); // cierra sus sesiones activas
        await logAudit(viewer, { action: `cuenta.${body.action}`, entityType: "cuenta", entityId: target.id, summary: `${body.action === "rechazar" ? "Rechazó" : "Suspendió"} la cuenta de ${who}${body.note ? `: ${body.note}` : ""}` }, req, tx);
      });
      queueDiscord("accounts", `Cuenta ${label(ACCOUNT_STATUS, status).toLowerCase()}`, `La cuenta de **${who}** fue ${label(ACCOUNT_STATUS, status).toLowerCase()}.`);
      return { ok: true };
    }
    case "reactivar": {
      if (target.accountStatus === "aprobada") throw badRequest("La cuenta ya está aprobada.");
      await Account.setAccountStatus(target.id, "aprobada", viewer.userId, body.note);
      await logAudit(viewer, { action: "cuenta.reactivar", entityType: "cuenta", entityId: target.id, summary: `Reactivó la cuenta de ${who}` }, req);
      await notifyUsers([target.id], { title: "Cuenta reactivada", body: "Tu cuenta vuelve a estar activa.", link: "/", category: "cuentas" });
      return { ok: true };
    }
    case "vincular": {
      const emp = await linkEmployee(viewer, target.id, body.employeeId);
      await logAudit(viewer, { action: "cuenta.vincular", entityType: "cuenta", entityId: target.id, summary: `Vinculó la cuenta ${who} con la ficha de ${emp.fullName}` }, req);
      await notifyUsers([target.id], { title: "Cuenta vinculada", body: `Tu cuenta se vinculó a la ficha de ${emp.fullName} (${emp.rankName}).`, link: `/personal/${emp.id}`, category: "cuentas" });
      return { ok: true };
    }
    case "desvincular": {
      const emp = await Employee.findEmployeeByUser(target.id);
      if (!emp) throw badRequest("La cuenta no está vinculada a ninguna ficha.");
      await Employee.linkEmployeeToUser(emp.id, null);
      await logAudit(viewer, { action: "cuenta.desvincular", entityType: "cuenta", entityId: target.id, summary: `Desvinculó la cuenta ${who} de la ficha de ${emp.fullName}` }, req);
      return { ok: true };
    }
  }
});
