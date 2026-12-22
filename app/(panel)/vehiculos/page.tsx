import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { employees, ranks, vehicles } from "@/lib/db/schema";
import { can, requirePageViewer } from "@/lib/server/viewer";
import { NoAccess } from "@/components/fleeca/ui";
import { VehiclesClient } from "./vehicles-client";

export const metadata: Metadata = { title: "Vehículos" };

export default async function VehiclesPage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "vehiculos.ver")) return <NoAccess />;
  const [list, emps] = await Promise.all([
    db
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
      .orderBy(asc(vehicles.plate)),
    db.select({ id: employees.id, fullName: employees.fullName, rankName: ranks.name }).from(employees).innerJoin(ranks, eq(ranks.id, employees.rankId)).orderBy(asc(ranks.position)),
  ]);
  return <VehiclesClient vehicles={list.map((v) => ({ ...v, updatedAt: v.updatedAt.toISOString() }))} employees={emps} canManage={can(viewer, "vehiculos.gestionar")} />;
}
