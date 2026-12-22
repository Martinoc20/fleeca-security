import { and, desc, gte, ilike, lte, or, eq, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import { handler, requirePermission } from "@/lib/server/http";

/** Solo lectura: la auditoría no expone rutas de modificación ni eliminación. */
export const GET = handler(async (req) => {
  await requirePermission(req, "auditoria.ver");
  const sp = new URL(req.url).searchParams;
  const q = sp.get("q")?.trim();
  const entity = sp.get("entidad")?.trim();
  const from = sp.get("desde");
  const to = sp.get("hasta");
  const page = Math.max(1, Number(sp.get("pagina") ?? 1) || 1);
  const csv = sp.get("formato") === "csv";
  const pageSize = csv ? 5000 : 50;

  const filters: SQL[] = [];
  if (q) {
    const like = `%${q.replace(/[%_]/g, "\\$&")}%`;
    filters.push(or(ilike(auditLogs.summary, like), ilike(auditLogs.actorName, like), ilike(auditLogs.action, like))!);
  }
  if (entity) filters.push(eq(auditLogs.entityType, entity));
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) filters.push(gte(auditLogs.createdAt, new Date(`${from}T00:00:00Z`)));
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) filters.push(lte(auditLogs.createdAt, new Date(`${to}T23:59:59Z`)));

  const rows = await db
    .select()
    .from(auditLogs)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);

  if (csv) {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const body = [
      ["Fecha (UTC)", "Usuario", "Acción", "Entidad", "ID", "Descripción", "IP"].join(";"),
      ...rows.slice(0, pageSize).map((r) => [r.createdAt.toISOString(), r.actorName, r.action, r.entityType, r.entityId ?? "", r.summary, r.ipAddress ?? ""].map(esc).join(";")),
    ].join("\r\n");
    return new Response("\uFEFF" + body, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="fleeca-auditoria.csv"' },
    });
  }
  return { logs: rows.slice(0, pageSize), hasMore: rows.length > pageSize, page };
});
