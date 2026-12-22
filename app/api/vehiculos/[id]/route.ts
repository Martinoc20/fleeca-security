import { and, eq, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { VEHICLE_STATUS, label } from "@/lib/constants";
import { conflict, handler, notFound, parseJson, requirePermission, zUuid } from "@/lib/server/http";
import { logAudit } from "@/lib/server/audit";
import { notifyUsers, userIdForEmployee } from "@/lib/server/notify";
import { vehicleSchema } from "@/lib/server/schemas";

type P = { id: string };

export const PATCH = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "vehiculos.gestionar");
  const body = await parseJson(req, vehicleSchema.partial());
  const [current] = await db.select().from(vehicles).where(eq(vehicles.id, id)).limit(1);
  if (!current) throw notFound("Vehículo no encontrado.");
  if (body.plate && body.plate !== current.plate) {
    const [dup] = await db.select({ id: vehicles.id }).from(vehicles).where(and(eq(vehicles.plate, body.plate), ne(vehicles.id, id))).limit(1);
    if (dup) throw conflict(`Ya existe un vehículo con la matrícula ${body.plate}.`);
  }
  await db.update(vehicles).set(body).where(eq(vehicles.id, id));
  const parts: string[] = [];
  if (body.status && body.status !== current.status) parts.push(`estado ${label(VEHICLE_STATUS, current.status)} → ${label(VEHICLE_STATUS, body.status)}`);
  if (body.assignedEmployeeId !== undefined && body.assignedEmployeeId !== current.assignedEmployeeId) parts.push("asignación");
  await logAudit(viewer, { action: "vehiculo.editar", entityType: "vehiculo", entityId: id, summary: `Actualizó el vehículo ${current.model} (${current.plate})${parts.length ? `: ${parts.join(", ")}` : ""}` }, req);
  if (body.assignedEmployeeId && body.assignedEmployeeId !== current.assignedEmployeeId) {
    const assignee = await userIdForEmployee(body.assignedEmployeeId);
    if (assignee && assignee !== viewer.userId) {
      await notifyUsers([assignee], { title: "Vehículo asignado", body: `Se te asignó el vehículo ${body.model ?? current.model} (${body.plate ?? current.plate}).`, link: "/vehiculos", category: "vehiculos" });
    }
  }
  return { ok: true };
});

export const DELETE = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "vehiculos.gestionar");
  const [current] = await db.select().from(vehicles).where(eq(vehicles.id, id)).limit(1);
  if (!current) throw notFound("Vehículo no encontrado.");
  await db.delete(vehicles).where(eq(vehicles.id, id));
  await logAudit(viewer, { action: "vehiculo.eliminar", entityType: "vehiculo", entityId: id, summary: `Eliminó el vehículo ${current.model} (${current.plate})` }, req);
  return { ok: true };
});
