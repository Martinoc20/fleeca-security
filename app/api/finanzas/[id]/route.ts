import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { financeTransactions } from "@/lib/db/schema";
import { handler, notFound, parseJson, requirePermission, zUuid } from "@/lib/server/http";
import { transactionSchema } from "@/lib/server/schemas";
import { logAudit } from "@/lib/server/audit";

type P = { id: string };

export const PATCH = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "finanzas.ver", "finanzas.gestionar");
  const body = await parseJson(req, transactionSchema.partial());
  const [current] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, id)).limit(1);
  if (!current) throw notFound("Movimiento no encontrado.");
  await db.update(financeTransactions).set(body).where(eq(financeTransactions.id, id));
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

export const DELETE = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "finanzas.ver", "finanzas.gestionar");
  const [current] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, id)).limit(1);
  if (!current) throw notFound("Movimiento no encontrado.");
  await db.delete(financeTransactions).where(eq(financeTransactions.id, id));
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
