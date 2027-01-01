import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/models/db";
import { employees, financeTransactions } from "@/models/schema";

export type TransactionInsert = typeof financeTransactions.$inferInsert;
export type TransactionUpdate = Partial<TransactionInsert>;

/** Movimientos con el empleado relacionado, del más reciente al más antiguo. */
export async function listTransactions() {
  return db
    .select({
      id: financeTransactions.id,
      type: financeTransactions.type,
      concept: financeTransactions.concept,
      category: financeTransactions.category,
      amount: financeTransactions.amount,
      date: financeTransactions.date,
      notes: financeTransactions.notes,
      employeeId: financeTransactions.employeeId,
      employeeName: employees.fullName,
    })
    .from(financeTransactions)
    .leftJoin(employees, eq(employees.id, financeTransactions.employeeId))
    .orderBy(desc(financeTransactions.date), desc(financeTransactions.createdAt));
}

export async function getTransaction(id: string) {
  const [row] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, id)).limit(1);
  return row ?? null;
}

export async function createTransaction(values: TransactionInsert) {
  const [row] = await db.insert(financeTransactions).values(values).returning({ id: financeTransactions.id });
  return row;
}

export async function updateTransaction(id: string, values: TransactionUpdate) {
  await db.update(financeTransactions).set(values).where(eq(financeTransactions.id, id));
}

export async function deleteTransaction(id: string) {
  await db.delete(financeTransactions).where(eq(financeTransactions.id, id));
}
