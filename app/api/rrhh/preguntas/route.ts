import { z } from "zod";
import { asc, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { interviewQuestions } from "@/lib/db/schema";
import { handler, parseJson, requirePermission, zText } from "@/lib/server/http";
import { SUGGESTED_QUESTIONS } from "@/lib/server/hr";
import { logAudit } from "@/lib/server/audit";

export const GET = handler(async (req) => {
  await requirePermission(req, "rrhh.gestionar");
  const rows = await db.select().from(interviewQuestions).orderBy(asc(interviewQuestions.sortOrder), asc(interviewQuestions.id));
  return { questions: rows };
});

const schema = z.union([
  z.object({ preset: z.literal(true) }),
  z.object({ question: zText(500), category: zText(60).default("General") }),
]);

export const POST = handler(async (req) => {
  const viewer = await requirePermission(req, "rrhh.gestionar");
  const body = await parseJson(req, schema);
  const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${interviewQuestions.sortOrder}), 0)` }).from(interviewQuestions);
  if ("preset" in body) {
    const existing = new Set((await db.select({ q: interviewQuestions.question }).from(interviewQuestions)).map((r) => r.q));
    const toAdd = SUGGESTED_QUESTIONS.filter((q) => !existing.has(q.question));
    if (toAdd.length) {
      await db.insert(interviewQuestions).values(toAdd.map((q, i) => ({ ...q, sortOrder: Number(max) + i + 1 })));
    }
    await logAudit(viewer, { action: "rrhh.preguntas.cargar", entityType: "rrhh", summary: `Cargó ${toAdd.length} preguntas sugeridas de entrevista` }, req);
    return { added: toAdd.length };
  }
  const [created] = await db
    .insert(interviewQuestions)
    .values({ question: body.question, category: body.category, sortOrder: Number(max) + 1 })
    .returning({ id: interviewQuestions.id });
  await logAudit(viewer, { action: "rrhh.preguntas.crear", entityType: "rrhh", entityId: created.id, summary: `Añadió la pregunta de entrevista «${body.question.slice(0, 80)}»` }, req);
  return { id: created.id };
});
