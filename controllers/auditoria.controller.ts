import "server-only";
import { handler, requirePermission } from "@/controllers/base/http";
import { searchAudit } from "@/models/audit.model";

/** GET /api/auditoria — solo lectura: la auditoría no expone rutas de modificación ni eliminación. */
export const list = handler(async (req) => {
  await requirePermission(req, "auditoria.ver");
  const sp = new URL(req.url).searchParams;
  const page = Math.max(1, Number(sp.get("pagina") ?? 1) || 1);
  const csv = sp.get("formato") === "csv";
  const pageSize = csv ? 5000 : 50;
  const rows = await searchAudit(
    { q: sp.get("q")?.trim(), entity: sp.get("entidad")?.trim(), from: sp.get("desde"), to: sp.get("hasta") },
    pageSize,
    (page - 1) * pageSize,
  );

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
