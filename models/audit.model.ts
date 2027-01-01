import "server-only";
import { and, desc, eq, gte, ilike, lte, or, type SQL } from "drizzle-orm";
import { db, type Tx } from "@/models/db";
import { auditLogs } from "@/models/schema";
import type { Viewer } from "@/models/viewer.model";
import { clientIp } from "@/lib/request";

export type AuditInput = {
  action: string;
  entityType: string;
  entityId?: string | number | null;
  summary: string;
  metadata?: Record<string, unknown>;
};

/** Registra una acción en la auditoría. Los registros son de solo inserción. */
export async function logAudit(
  actor: Pick<Viewer, "userId" | "name" | "username"> | null,
  input: AuditInput,
  req?: Request,
  tx?: Tx,
) {
  const runner = tx ?? db;
  await runner.insert(auditLogs).values({
    actorUserId: actor?.userId ?? null,
    actorName: actor ? `${actor.name} (@${actor.username})` : "Sistema",
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId != null ? String(input.entityId) : null,
    summary: input.summary,
    metadata: input.metadata ?? null,
    ipAddress: req ? clientIp(req) : null,
  });
}

export type AuditFilters = { q?: string | null; entity?: string | null; from?: string | null; to?: string | null };

/** Búsqueda paginada en la auditoría (solo lectura). Devuelve limit + 1 filas para saber si hay más. */
export async function searchAudit(filters: AuditFilters, limit: number, offset: number) {
  const where: SQL[] = [];
  if (filters.q) {
    const like = `%${filters.q.replace(/[%_]/g, "\\$&")}%`;
    where.push(or(ilike(auditLogs.summary, like), ilike(auditLogs.actorName, like), ilike(auditLogs.action, like))!);
  }
  if (filters.entity) where.push(eq(auditLogs.entityType, filters.entity));
  if (filters.from && /^\d{4}-\d{2}-\d{2}$/.test(filters.from)) where.push(gte(auditLogs.createdAt, new Date(`${filters.from}T00:00:00Z`)));
  if (filters.to && /^\d{4}-\d{2}-\d{2}$/.test(filters.to)) where.push(lte(auditLogs.createdAt, new Date(`${filters.to}T23:59:59Z`)));
  return db
    .select()
    .from(auditLogs)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
    .limit(limit + 1)
    .offset(offset);
}

export async function listRecentAudit(limit: number) {
  return db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(limit);
}
