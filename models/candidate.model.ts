import "server-only";
import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/models/db";
import { candidates, interviewQuestions } from "@/models/schema";

export type CandidateInsert = typeof candidates.$inferInsert;
export type CandidateUpdate = Partial<CandidateInsert>;

// ---------- Candidatos ----------

export async function listCandidates() {
  return db.select().from(candidates).orderBy(desc(candidates.createdAt));
}

export async function getCandidate(id: string) {
  const [row] = await db.select().from(candidates).where(eq(candidates.id, id)).limit(1);
  return row ?? null;
}

export async function createCandidate(values: CandidateInsert) {
  const [row] = await db.insert(candidates).values(values).returning({ id: candidates.id });
  return row;
}

export async function updateCandidate(id: string, values: CandidateUpdate) {
  await db.update(candidates).set(values).where(eq(candidates.id, id));
}

export async function deleteCandidate(id: string) {
  await db.delete(candidates).where(eq(candidates.id, id));
}

/** Marca la candidatura como contratada y la enlaza con la nueva ficha. */
export async function markHired(candidateId: string, employeeId: string) {
  await db.update(candidates).set({ status: "contratado", employeeId }).where(eq(candidates.id, candidateId));
}

/** Postulaciones recientes desde la misma conexión (antiabuso del formulario público). */
export async function countRecentByIpHash(ipHash: string, since: Date) {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(candidates)
    .where(and(eq(candidates.ipHash, ipHash), gte(candidates.createdAt, since)));
  return count;
}

export async function findOpenApplication(discordUsername: string) {
  const [row] = await db
    .select({ id: candidates.id })
    .from(candidates)
    .where(and(eq(candidates.discordUsername, discordUsername), sql`${candidates.status} in ('nuevo','entrevista')`))
    .limit(1);
  return row ?? null;
}

// ---------- Preguntas de entrevista ----------

export type QuestionUpdate = Partial<typeof interviewQuestions.$inferInsert>;

export async function listQuestions() {
  return db.select().from(interviewQuestions).orderBy(asc(interviewQuestions.sortOrder), asc(interviewQuestions.id));
}

export async function maxQuestionOrder() {
  const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${interviewQuestions.sortOrder}), 0)` }).from(interviewQuestions);
  return Number(max);
}

export async function listQuestionTexts() {
  return new Set((await db.select({ q: interviewQuestions.question }).from(interviewQuestions)).map((r) => r.q));
}

export async function insertQuestions(rows: { question: string; category: string; sortOrder: number }[]) {
  if (rows.length === 0) return [];
  return db.insert(interviewQuestions).values(rows).returning({ id: interviewQuestions.id });
}

/** Devuelve false si la pregunta no existe. */
export async function updateQuestion(id: number, values: QuestionUpdate) {
  const res = await db.update(interviewQuestions).set(values).where(eq(interviewQuestions.id, id)).returning({ id: interviewQuestions.id });
  return res.length > 0;
}

/** Devuelve el texto de la pregunta eliminada, o null si no existía. */
export async function deleteQuestion(id: number) {
  const res = await db.delete(interviewQuestions).where(eq(interviewQuestions.id, id)).returning({ question: interviewQuestions.question });
  return res[0]?.question ?? null;
}
