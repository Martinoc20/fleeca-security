import "server-only";
import { and, asc, eq, ne } from "drizzle-orm";
import { db } from "@/models/db";
import { employees, vehicles } from "@/models/schema";

export type VehicleInsert = typeof vehicles.$inferInsert;
export type VehicleUpdate = Partial<VehicleInsert>;

/** Vehículos con el nombre del empleado asignado. */
export async function listVehicles() {
  return db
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
}

/** Lista simple para selectores. */
export async function listVehicleOptions() {
  return db.select({ id: vehicles.id, model: vehicles.model, plate: vehicles.plate, status: vehicles.status }).from(vehicles).orderBy(asc(vehicles.plate));
}

export async function getVehicle(id: string) {
  const [row] = await db.select().from(vehicles).where(eq(vehicles.id, id)).limit(1);
  return row ?? null;
}

export async function plateInUse(plate: string, excludeId?: string) {
  const [row] = await db
    .select({ id: vehicles.id })
    .from(vehicles)
    .where(excludeId ? and(eq(vehicles.plate, plate), ne(vehicles.id, excludeId)) : eq(vehicles.plate, plate))
    .limit(1);
  return !!row;
}

export async function createVehicle(values: VehicleInsert) {
  const [row] = await db.insert(vehicles).values(values).returning({ id: vehicles.id });
  return row;
}

export async function updateVehicle(id: string, values: VehicleUpdate) {
  await db.update(vehicles).set(values).where(eq(vehicles.id, id));
}

export async function deleteVehicle(id: string) {
  await db.delete(vehicles).where(eq(vehicles.id, id));
}
