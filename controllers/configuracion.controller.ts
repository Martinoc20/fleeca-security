import "server-only";
import { z } from "zod";
import { ALL_PERMISSIONS, type Permission } from "@/lib/constants";
import { badRequest, forbidden, handler, parseJson, requirePermission, zOptText } from "@/controllers/base/http";
import { canActOnRank } from "@/models/viewer.model";
import * as Settings from "@/models/settings.model";
import { getRankById } from "@/models/employee.model";
import { transaction } from "@/models/db";
import { logAudit } from "@/models/audit.model";

// ---------- Configuración general: /api/configuracion ----------

const settingsSchema = z.object({
  registrationOpen: z.boolean(),
  applicationsOpen: z.boolean(),
  loginNotice: zOptText(500),
  applicationIntro: zOptText(2000),
});

export const getSettings = handler(async (req) => {
  await requirePermission(req, "configuracion.gestionar");
  return { settings: await Settings.getPlatformSettings() };
});

export const updateSettings = handler(async (req) => {
  const viewer = await requirePermission(req, "configuracion.gestionar");
  const body = await parseJson(req, settingsSchema);
  await Settings.updatePlatformSettings({ ...body, updatedById: viewer.userId });
  await logAudit(viewer, { action: "configuracion.editar", entityType: "configuracion", summary: `Actualizó la configuración general (registro ${body.registrationOpen ? "abierto" : "cerrado"}, postulaciones ${body.applicationsOpen ? "abiertas" : "cerradas"})` }, req);
  return { settings: await Settings.getPlatformSettings() };
});

// ---------- Matriz de permisos: /api/configuracion/permisos ----------

export const listPermissions = handler(async (req) => {
  await requirePermission(req, "configuracion.gestionar");
  return { ranks: await Settings.listRanksWithPermissions() };
});

const permissionsSchema = z.object({
  rankId: z.coerce.number().int().positive(),
  permissions: z.array(z.enum(ALL_PERMISSIONS as [Permission, ...Permission[]])).max(ALL_PERMISSIONS.length),
});

/** Actualiza los permisos de un rango. Solo sobre rangos inferiores (la Cúpula y el superadmin, sobre todos). */
export const updatePermissions = handler(async (req) => {
  const viewer = await requirePermission(req, "configuracion.gestionar");
  const body = await parseJson(req, permissionsSchema);
  const rank = await getRankById(body.rankId);
  if (!rank) throw badRequest("Rango inválido.");
  if (!canActOnRank(viewer, rank.position)) throw forbidden("Solo puedes modificar permisos de rangos inferiores al tuyo.");
  if (rank.position === 1 && !body.permissions.includes("configuracion.gestionar")) {
    throw badRequest("La Cúpula debe conservar el permiso de configuración para evitar perder el acceso administrativo.");
  }
  const unique = [...new Set(body.permissions)];
  const before = await Settings.getRankPermissions(rank.id);
  await transaction(async (tx) => {
    await Settings.replaceRankPermissions(rank.id, unique, tx);
    const added = unique.filter((p) => !before.includes(p));
    const removed = before.filter((p) => !unique.includes(p as Permission));
    await logAudit(
      viewer,
      {
        action: "permisos.editar",
        entityType: "rango",
        entityId: rank.id,
        summary: `Modificó los permisos del rango ${rank.name} (+${added.length} / −${removed.length})`,
        metadata: { added, removed },
      },
      req,
      tx,
    );
  });
  return { ok: true };
});
