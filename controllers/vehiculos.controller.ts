import "server-only";
import { VEHICLE_STATUS, label } from "@/lib/constants";
import { conflict, handler, notFound, parseJson, requirePermission, zUuid } from "@/controllers/base/http";
import { vehicleSchema } from "@/controllers/validators/schemas";
import * as Vehicle from "@/models/vehicle.model";
import { logAudit } from "@/models/audit.model";
import { notifyUsers, userIdForEmployee } from "@/models/notification.model";

type P = { id: string };

// GET /api/vehiculos
export const list = handler(async (req) => {
  await requirePermission(req, "vehiculos.ver");
  return { vehicles: await Vehicle.listVehicles() };
});

// POST /api/vehiculos
export const create = handler(async (req) => {
  const viewer = await requirePermission(req, "vehiculos.gestionar");
  const body = await parseJson(req, vehicleSchema);
  if (await Vehicle.plateInUse(body.plate)) throw conflict(`Ya existe un vehículo con la matrícula ${body.plate}.`);
  const created = await Vehicle.createVehicle({ ...body, createdById: viewer.userId });
  await logAudit(viewer, { action: "vehiculo.crear", entityType: "vehiculo", entityId: created.id, summary: `Registró el vehículo ${body.model} (${body.plate})` }, req);
  const assignee = await userIdForEmployee(body.assignedEmployeeId);
  if (assignee && assignee !== viewer.userId) {
    await notifyUsers([assignee], { title: "Vehículo asignado", body: `Se te asignó el vehículo ${body.model} (${body.plate}).`, link: "/vehiculos", category: "vehiculos" });
  }
  return { id: created.id };
});

// PATCH /api/vehiculos/[id]
export const update = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "vehiculos.gestionar");
  const body = await parseJson(req, vehicleSchema.partial());
  const current = await Vehicle.getVehicle(id);
  if (!current) throw notFound("Vehículo no encontrado.");
  if (body.plate && body.plate !== current.plate && (await Vehicle.plateInUse(body.plate, id))) throw conflict(`Ya existe un vehículo con la matrícula ${body.plate}.`);
  await Vehicle.updateVehicle(id, body);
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

// DELETE /api/vehiculos/[id]
export const remove = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "vehiculos.gestionar");
  const current = await Vehicle.getVehicle(id);
  if (!current) throw notFound("Vehículo no encontrado.");
  await Vehicle.deleteVehicle(id);
  await logAudit(viewer, { action: "vehiculo.eliminar", entityType: "vehiculo", entityId: id, summary: `Eliminó el vehículo ${current.model} (${current.plate})` }, req);
  return { ok: true };
});
