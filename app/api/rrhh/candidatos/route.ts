import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { candidates } from "@/lib/db/schema";
import { handler, parseJson, requirePermission } from "@/lib/server/http";
import { candidateBaseSchema } from "@/lib/server/hr";
import { logAudit } from "@/lib/server/audit";

export const GET = handler(async (req) => {
  await requirePermission(req, "rrhh.gestionar");
  const rows = await db.select().from(candidates).orderBy(desc(candidates.createdAt));
  // El hash de IP (antiabuso del formulario público) no se expone.
  return { candidates: rows.map((c) => ({ ...c, ipHash: undefined })) };
});

export const POST = handler(async (req) => {
  const viewer = await requirePermission(req, "rrhh.gestionar");
  const body = await parseJson(req, candidateBaseSchema);
  const [created] = await db
    .insert(candidates)
    .values({ ...body, age: body.age ?? null, source: "interno", createdById: viewer.userId })
    .returning({ id: candidates.id });
  await logAudit(viewer, { action: "rrhh.candidato.crear", entityType: "candidato", entityId: created.id, summary: `Registró al candidato ${body.fullName} (@${body.discordUsername})` }, req);
  return { id: created.id };
});
