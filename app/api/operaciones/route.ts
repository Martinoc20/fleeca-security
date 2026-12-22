import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { operationParticipants, operations } from "@/lib/db/schema";
import { handler, parseJson, requirePermission } from "@/lib/server/http";
import { operationSchema } from "@/lib/server/schemas";
import { logAudit } from "@/lib/server/audit";
import { notifyUsers, queueDiscord, userIdsForEmployees } from "@/lib/server/notify";

export const GET = handler(async (req) => {
  await requirePermission(req, "operaciones.ver");
  const rows = await db.query.operations.findMany({
    orderBy: desc(operations.scheduledAt),
    with: {
      responsible: { columns: { id: true, fullName: true } },
      vehicle: { columns: { id: true, model: true, plate: true } },
      participants: { with: { employee: { columns: { id: true, fullName: true } } } },
    },
  });
  return { operations: rows };
});

export const POST = handler(async (req) => {
  const viewer = await requirePermission(req, "operaciones.gestionar");
  const body = await parseJson(req, operationSchema);
  const participantIds = [...new Set(body.participantIds)];
  const id = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(operations)
      .values({
        title: body.title,
        type: body.type,
        description: body.description,
        location: body.location,
        status: body.status,
        scheduledAt: new Date(body.scheduledAt),
        responsibleId: body.responsibleId,
        vehicleId: body.vehicleId,
        createdById: viewer.userId,
      })
      .returning({ id: operations.id });
    if (participantIds.length) {
      await tx.insert(operationParticipants).values(participantIds.map((employeeId) => ({ operationId: created.id, employeeId })));
    }
    await logAudit(viewer, { action: "operacion.crear", entityType: "operacion", entityId: created.id, summary: `Registró la operación «${body.title}»` }, req, tx);
    return created.id;
  });

  const involved = await userIdsForEmployees([...participantIds, ...(body.responsibleId ? [body.responsibleId] : [])]);
  await notifyUsers(
    involved.filter((u) => u !== viewer.userId),
    { title: "Asignado a una operación", body: `Formas parte de la operación «${body.title}».`, link: "/operaciones", category: "operaciones" },
  );
  queueDiscord("operations", "Nueva operación", `**${body.title}** (${body.type}) · ${new Date(body.scheduledAt).toLocaleString("es-ES")}`, "/operaciones");
  return { id };
});
