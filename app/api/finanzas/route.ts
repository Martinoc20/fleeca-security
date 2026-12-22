import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { employees, financeTransactions } from "@/lib/db/schema";
import { TRANSACTION_TYPES, label } from "@/lib/constants";
import { handler, parseJson, requirePermission } from "@/lib/server/http";
import { transactionSchema } from "@/lib/server/schemas";
import { logAudit } from "@/lib/server/audit";

export const GET = handler(async (req) => {
  await requirePermission(req, "finanzas.ver");
  const url = new URL(req.url);
  const format = url.searchParams.get("formato");
  const rows = await db
    .select({
      id: financeTransactions.id,
      type: financeTransactions.type,
      concept: financeTransactions.concept,
      category: financeTransactions.category,
      amount: financeTransactions.amount,
      date: financeTransactions.date,
      notes: financeTransactions.notes,
      employeeName: employees.fullName,
    })
    .from(financeTransactions)
    .leftJoin(employees, eq(employees.id, financeTransactions.employeeId))
    .orderBy(desc(financeTransactions.date), desc(financeTransactions.createdAt));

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

export const POST = handler(async (req) => {
  const viewer = await requirePermission(req, "finanzas.ver", "finanzas.gestionar");
  const body = await parseJson(req, transactionSchema);
  const [created] = await db
    .insert(financeTransactions)
    .values({ ...body, createdById: viewer.userId })
    .returning({ id: financeTransactions.id });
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
