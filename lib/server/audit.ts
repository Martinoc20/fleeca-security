import "server-only";
import { db, type Tx } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import type { Viewer } from "@/lib/server/viewer";
import { clientIp } from "@/lib/server/http";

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
