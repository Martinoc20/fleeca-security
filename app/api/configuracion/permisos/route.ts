import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { rankPermissions, ranks } from "@/lib/db/schema";
import { ALL_PERMISSIONS, type Permission } from "@/lib/constants";
import { badRequest, forbidden, handler, parseJson, requirePermission } from "@/lib/server/http";
import { canActOnRank } from "@/lib/server/viewer";
import { logAudit } from "@/lib/server/audit";

export const GET = handler(async (req) => {
  await requirePermission(req, "configuracion.gestionar");
  const rankRows = await db.select().from(ranks).orderBy(ranks.position);
  const perms = await db.select().from(rankPermissions);
  return {
    ranks: rankRows.map((r) => ({ ...r, permissions: perms.filter((p) => p.rankId === r.id).map((p) => p.permission) })),
  };
});

const schema = z.object({
  rankId: z.coerce.number().int().positive(),
  permissions: z.array(z.enum(ALL_PERMISSIONS as [Permission, ...Permission[]])).max(ALL_PERMISSIONS.length),
});

/** Actualiza los permisos de un rango. Solo sobre rangos inferiores (la Cúpula y el superadmin, sobre todos). */
export const PUT = handler(async (req) => {
  const viewer = await requirePermission(req, "configuracion.gestionar");
  const body = await parseJson(req, schema);
  const [rank] = await db.select().from(ranks).where(eq(ranks.id, body.rankId)).limit(1);
  if (!rank) throw badRequest("Rango inválido.");
  if (!canActOnRank(viewer, rank.position)) throw forbidden("Solo puedes modificar permisos de rangos inferiores al tuyo.");
  if (rank.position === 1 && !body.permissions.includes("configuracion.gestionar")) {
    throw badRequest("La Cúpula debe conservar el permiso de configuración para evitar perder el acceso administrativo.");
  }
  const unique = [...new Set(body.permissions)];
  const before = (await db.select().from(rankPermissions).where(eq(rankPermissions.rankId, rank.id))).map((p) => p.permission);
  await db.transaction(async (tx) => {
    await tx.delete(rankPermissions).where(eq(rankPermissions.rankId, rank.id));
    if (unique.length) await tx.insert(rankPermissions).values(unique.map((permission) => ({ rankId: rank.id, permission })));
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
