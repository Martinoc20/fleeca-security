import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/models/db";
import { disciplineRecords, employees, ranks } from "@/models/schema";

export type DisciplineInsert = typeof disciplineRecords.$inferInsert;
export type DisciplineUpdate = Partial<DisciplineInsert>;

export async function listRecords() {
  return db.select().from(disciplineRecords).orderBy(desc(disciplineRecords.incidentDate), desc(disciplineRecords.createdAt));
}

/** Registros con la posición jerárquica actual del empleado (para saber si son editables). */
export async function listRecordsWithRank() {
  return db
    .select({ r: disciplineRecords, rankPosition: ranks.position })
    .from(disciplineRecords)
    .leftJoin(employees, eq(employees.id, disciplineRecords.employeeId))
    .leftJoin(ranks, eq(ranks.id, employees.rankId))
    .orderBy(desc(disciplineRecords.incidentDate), desc(disciplineRecords.createdAt));
}

export async function getRecord(id: string) {
  const [row] = await db.select().from(disciplineRecords).where(eq(disciplineRecords.id, id)).limit(1);
  return row ?? null;
}

export async function createRecord(values: DisciplineInsert) {
  const [row] = await db.insert(disciplineRecords).values(values).returning({ id: disciplineRecords.id });
  return row;
}

export async function updateRecord(id: string, values: DisciplineUpdate) {
  await db.update(disciplineRecords).set(values).where(eq(disciplineRecords.id, id));
}

export async function deleteRecord(id: string) {
  await db.delete(disciplineRecords).where(eq(disciplineRecords.id, id));
}
