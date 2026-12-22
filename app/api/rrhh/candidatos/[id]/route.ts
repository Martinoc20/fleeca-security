import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { candidates } from "@/lib/db/schema";
import { CANDIDATE_STATUS, label } from "@/lib/constants";
import { handler, notFound, parseJson, requirePermission, zUuid } from "@/lib/server/http";
import { candidateUpdateSchema } from "@/lib/server/hr";
import { logAudit } from "@/lib/server/audit";

type P = { id: string };

export const PATCH = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "rrhh.gestionar");
  const body = await parseJson(req, candidateUpdateSchema);
  const [current] = await db.select().from(candidates).where(eq(candidates.id, id)).limit(1);
  if (!current) throw notFound("Candidato no encontrado.");
  const { interviewDate, ...rest } = body;
  const update: Partial<typeof candidates.$inferInsert> = { ...rest };
  if (interviewDate !== undefined) update.interviewDate = interviewDate ? new Date(interviewDate) : null;
  await db.update(candidates).set(update).where(eq(candidates.id, id));
  const statusPart = body.status && body.status !== current.status ? `: ${label(CANDIDATE_STATUS, current.status)} → ${label(CANDIDATE_STATUS, body.status)}` : "";
  await logAudit(viewer, { action: "rrhh.candidato.editar", entityType: "candidato", entityId: id, summary: `Actualizó al candidato ${current.fullName}${statusPart}` }, req);
  return { ok: true };
});

export const DELETE = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "rrhh.gestionar");
  const [current] = await db.select().from(candidates).where(eq(candidates.id, id)).limit(1);
  if (!current) throw notFound("Candidato no encontrado.");
  await db.delete(candidates).where(eq(candidates.id, id));
  await logAudit(viewer, { action: "rrhh.candidato.eliminar", entityType: "candidato", entityId: id, summary: `Eliminó la candidatura de ${current.fullName}` }, req);
  return { ok: true };
});
