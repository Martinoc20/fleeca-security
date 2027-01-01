import type { Metadata } from "next";
import { can, requirePageViewer } from "@/controllers/base/session";
import { listOperations } from "@/models/operation.model";
import { listEmployeeOptions } from "@/models/employee.model";
import { listVehicleOptions } from "@/models/vehicle.model";
import { NoAccess } from "@/views/components/fleeca/ui";
import { OperationsClient } from "@/views/operaciones/operations-client";

export const metadata: Metadata = { title: "Operaciones" };

export default async function OperationsPage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "operaciones.ver")) return <NoAccess />;
  const [ops, emps, vehs] = await Promise.all([listOperations(), listEmployeeOptions(), listVehicleOptions()]);
  return (
    <OperationsClient
      canManage={can(viewer, "operaciones.gestionar")}
      employees={emps.map(({ id, fullName, rankName, status }) => ({ id, fullName, rankName, status }))}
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
