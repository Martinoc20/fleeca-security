import "server-only";
import { TRANSACTION_TYPES, label } from "@/lib/constants";
import { handler, notFound, parseJson, requirePermission, zUuid } from "@/controllers/base/http";
import { transactionSchema } from "@/controllers/validators/schemas";
import * as Finance from "@/models/finance.model";
import { logAudit } from "@/models/audit.model";

type P = { id: string };

// GET /api/finanzas (?formato=csv para exportar)
export const list = handler(async (req) => {
  await requirePermission(req, "finanzas.ver");
  const format = new URL(req.url).searchParams.get("formato");
  const rows = await Finance.listTransactions();
  if (format === "csv") {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [
      ["Fecha", "Tipo", "Concepto", "Categoría", "Importe", "Empleado", "Notas"].join(";"),
      ...rows.map((r) => [r.date, label(TRANSACTION_TYPES, r.type), r.concept, r.category, r.amount, r.employeeName ?? "", r.notes ?? ""].map(esc).join(";")),
    ].join("\r\n");
    return new Response("\uFEFF" + csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="fleeca-finanzas.csv"' },
    });
  }
  return { transactions: rows };
});

// POST /api/finanzas
export const create = handler(async (req) => {
  const viewer = await requirePermission(req, "finanzas.ver", "finanzas.gestionar");
  const body = await parseJson(req, transactionSchema);
  const created = await Finance.createTransaction({ ...body, createdById: viewer.userId });
  await logAudit(
    viewer,
    {
      action: "finanzas.crear",
      entityType: "finanzas",
      entityId: created.id,
      summary: `Registró un ${label(TRANSACTION_TYPES, body.type).toLowerCase()} de $${body.amount.toLocaleString("es-ES")}: ${body.concept}`,
    },
    req,
  );
  return { id: created.id };
});

// PATCH /api/finanzas/[id]
export const update = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "finanzas.ver", "finanzas.gestionar");
  const body = await parseJson(req, transactionSchema.partial());
  const current = await Finance.getTransaction(id);
  if (!current) throw notFound("Movimiento no encontrado.");
  await Finance.updateTransaction(id, body);
  await logAudit(
    viewer,
    {
      action: "finanzas.editar",
      entityType: "finanzas",
      entityId: id,
      summary: `Editó el movimiento «${current.concept}»`,
      metadata: { before: { amount: current.amount, type: current.type, concept: current.concept }, after: body },
    },
    req,
  );
  return { ok: true };
});

// DELETE /api/finanzas/[id]
export const remove = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "finanzas.ver", "finanzas.gestionar");
  const current = await Finance.getTransaction(id);
  if (!current) throw notFound("Movimiento no encontrado.");
  await Finance.deleteTransaction(id);
  await logAudit(
    viewer,
    {
      action: "finanzas.eliminar",
      entityType: "finanzas",
      entityId: id,
      summary: `Eliminó el movimiento «${current.concept}» ($${current.amount.toLocaleString("es-ES")})`,
      metadata: { snapshot: { ...current } },
    },
    req,
  );
  return { ok: true };
});
