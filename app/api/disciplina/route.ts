import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { disciplineRecords } from "@/lib/db/schema";
import { DISCIPLINE_TYPES, label } from "@/lib/constants";
import { handler, parseJson, requirePermission } from "@/lib/server/http";
import { disciplineSchema } from "@/lib/server/schemas";
import { loadManageableEmployee } from "@/lib/server/employees";
import { logAudit } from "@/lib/server/audit";
import { notifyUsers } from "@/lib/server/notify";

export const GET = handler(async (req) => {
  await requirePermission(req, "disciplina.ver");
  const rows = await db.select().from(disciplineRecords).orderBy(desc(disciplineRecords.incidentDate), desc(disciplineRecords.createdAt));
  return { records: rows };
});

export const POST = handler(async (req) => {
  const viewer = await requirePermission(req, "disciplina.ver", "disciplina.gestionar");
  const body = await parseJson(req, disciplineSchema);
  const emp = await loadManageableEmployee(viewer, body.employeeId);
  const [created] = await db
    .insert(disciplineRecords)
    .values({
      ...body,
      employeeName: emp.fullName,
      responsibleUserId: viewer.userId,
      responsibleName: viewer.name,
    })
    .returning({ id: disciplineRecords.id });
  await logAudit(
    viewer,
    {
      action: "disciplina.crear",
      entityType: "disciplina",
      entityId: created.id,
      summary: `Registró ${label(DISCIPLINE_TYPES, body.type).toLowerCase()} para ${emp.fullName}: ${body.title}`,
    },
    req,
  );
  await notifyUsers([emp.userId], {
    title: "Nuevo registro disciplinario",
    body: `Se registró una novedad (${label(DISCIPLINE_TYPES, body.type)}) en tu historial: ${body.title}.`,
    link: `/personal/${emp.id}`,
    category: "disciplina",
  });
  return { id: created.id };
});
