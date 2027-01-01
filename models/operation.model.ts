import "server-only";
import { desc, eq } from "drizzle-orm";
import { db, type Tx } from "@/models/db";
import { operationParticipants, operations } from "@/models/schema";

export type OperationInsert = typeof operations.$inferInsert;
export type OperationUpdate = Partial<OperationInsert>;

/** Operaciones con responsable, vehículo y participantes, de la más reciente a la más antigua. */
export async function listOperations() {
  return db.query.operations.findMany({
    orderBy: desc(operations.scheduledAt),
    with: {
      responsible: { columns: { id: true, fullName: true } },
      vehicle: { columns: { id: true, model: true, plate: true } },
      participants: { with: { employee: { columns: { id: true, fullName: true } } } },
    },
  });
}

export async function getOperation(id: string) {
  const [row] = await db.select().from(operations).where(eq(operations.id, id)).limit(1);
  return row ?? null;
}

export async function createOperation(values: OperationInsert, tx: Tx) {
  const [row] = await tx.insert(operations).values(values).returning({ id: operations.id });
  return row;
}

export async function updateOperation(id: string, values: OperationUpdate, tx: Tx) {
  if (Object.keys(values).length) await tx.update(operations).set(values).where(eq(operations.id, id));
}

/** Reemplaza la lista de participantes. */
export async function setParticipants(operationId: string, employeeIds: string[], tx: Tx, replace = true) {
  if (replace) await tx.delete(operationParticipants).where(eq(operationParticipants.operationId, operationId));
  const unique = [...new Set(employeeIds)];
  if (unique.length) await tx.insert(operationParticipants).values(unique.map((employeeId) => ({ operationId, employeeId })));
}

export async function deleteOperation(id: string) {
  await db.delete(operations).where(eq(operations.id, id));
}
