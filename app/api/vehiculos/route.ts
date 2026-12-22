import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { employees, vehicles } from "@/lib/db/schema";
import { conflict, handler, parseJson, requirePermission } from "@/lib/server/http";
import { vehicleSchema } from "@/lib/server/schemas";
import { logAudit } from "@/lib/server/audit";
import { notifyUsers, userIdForEmployee } from "@/lib/server/notify";

export const GET = handler(async (req) => {
  await requirePermission(req, "vehiculos.ver");
  const rows = await db
    .select({
      id: vehicles.id,
      model: vehicles.model,
      plate: vehicles.plate,
      type: vehicles.type,
      status: vehicles.status,
      notes: vehicles.notes,
      assignedEmployeeId: vehicles.assignedEmployeeId,
      assignedName: employees.fullName,
      updatedAt: vehicles.updatedAt,
    })
    .from(vehicles)
    .leftJoin(employees, eq(employees.id, vehicles.assignedEmployeeId))
    .orderBy(asc(vehicles.plate));
  return { vehicles: rows };
});

export const POST = handler(async (req) => {
  const viewer = await requirePermission(req, "vehiculos.gestionar");
  const body = await parseJson(req, vehicleSchema);
  const [dup] = await db.select({ id: vehicles.id }).from(vehicles).where(eq(vehicles.plate, body.plate)).limit(1);
  if (dup) throw conflict(`Ya existe un vehículo con la matrícula ${body.plate}.`);
  const [created] = await db
    .insert(vehicles)
    .values({ ...body, createdById: viewer.userId })
    .returning({ id: vehicles.id });
  await logAudit(viewer, { action: "vehiculo.crear", entityType: "vehiculo", entityId: created.id, summary: `Registró el vehículo ${body.model} (${body.plate})` }, req);
  const assignee = await userIdForEmployee(body.assignedEmployeeId);
  if (assignee && assignee !== viewer.userId) {
    await notifyUsers([assignee], { title: "Vehículo asignado", body: `Se te asignó el vehículo ${body.model} (${body.plate}).`, link: "/vehiculos", category: "vehiculos" });
  }
  return { id: created.id };
});
