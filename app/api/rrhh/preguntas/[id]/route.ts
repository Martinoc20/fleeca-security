import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { interviewQuestions } from "@/lib/db/schema";
import { handler, notFound, parseJson, requirePermission, zText } from "@/lib/server/http";
import { logAudit } from "@/lib/server/audit";

type P = { id: string };

const schema = z
  .object({
    question: zText(500),
    category: zText(60),
    active: z.boolean(),
    sortOrder: z.coerce.number().int().min(0).max(10000),
  })
  .partial();

function parseId(id: string) {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) throw notFound("Pregunta no encontrada.");
  return n;
}

export const PATCH = handler<P>(async (req, { id }) => {
  const viewer = await requirePermission(req, "rrhh.gestionar");
  const qid = parseId(id);
  const body = await parseJson(req, schema);
  const res = await db.update(interviewQuestions).set(body).where(eq(interviewQuestions.id, qid)).returning({ id: interviewQuestions.id });
  if (!res.length) throw notFound("Pregunta no encontrada.");
  await logAudit(viewer, { action: "rrhh.preguntas.editar", entityType: "rrhh", entityId: qid, summary: "Editó una pregunta de entrevista" }, req);
  return { ok: true };
});

export const DELETE = handler<P>(async (req, { id }) => {
  const viewer = await requirePermission(req, "rrhh.gestionar");
  const qid = parseId(id);
  const res = await db.delete(interviewQuestions).where(eq(interviewQuestions.id, qid)).returning({ question: interviewQuestions.question });
  if (!res.length) throw notFound("Pregunta no encontrada.");
  await logAudit(viewer, { action: "rrhh.preguntas.eliminar", entityType: "rrhh", entityId: qid, summary: `Eliminó la pregunta «${res[0].question.slice(0, 80)}»` }, req);
  return { ok: true };
});
