import type { Metadata } from "next";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { employees, operations, ranks, vehicles } from "@/lib/db/schema";
import { can, requirePageViewer } from "@/lib/server/viewer";
import { NoAccess } from "@/components/fleeca/ui";
import { OperationsClient } from "./operations-client";

export const metadata: Metadata = { title: "Operaciones" };

export default async function OperationsPage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "operaciones.ver")) return <NoAccess />;
  const [ops, emps, vehs] = await Promise.all([
    db.query.operations.findMany({
      orderBy: desc(operations.scheduledAt),
      with: {
        responsible: { columns: { id: true, fullName: true } },
        vehicle: { columns: { id: true, model: true, plate: true } },
        participants: { with: { employee: { columns: { id: true, fullName: true } } } },
      },
    }),
    db.select({ id: employees.id, fullName: employees.fullName, rankName: ranks.name, status: employees.status }).from(employees).innerJoin(ranks, eq(ranks.id, employees.rankId)).orderBy(asc(ranks.position), asc(employees.fullName)),
    db.select({ id: vehicles.id, model: vehicles.model, plate: vehicles.plate, status: vehicles.status }).from(vehicles).orderBy(asc(vehicles.plate)),
  ]);
  return (
    <OperationsClient
      canManage={can(viewer, "operaciones.gestionar")}
      employees={emps}
      vehicles={vehs}
      operations={ops.map((o) => ({
        id: o.id,
        title: o.title,
        type: o.type,
        description: o.description,
        location: o.location,
        status: o.status,
        scheduledAt: o.scheduledAt.toISOString(),
        responsibleId: o.responsibleId,
        responsibleName: o.responsible?.fullName ?? null,
        vehicleId: o.vehicleId,
        vehicleLabel: o.vehicle ? `${o.vehicle.model} (${o.vehicle.plate})` : null,
        participants: o.participants.map((p) => ({ id: p.employee.id, fullName: p.employee.fullName })),
      }))}
    />
  );
}
