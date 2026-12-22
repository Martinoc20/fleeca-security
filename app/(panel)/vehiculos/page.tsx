import type { Metadata } from "next";
import { can, requirePageViewer } from "@/controllers/base/session";
import { listVehicles } from "@/models/vehicle.model";
import { listEmployeeOptions } from "@/models/employee.model";
import { NoAccess } from "@/views/components/fleeca/ui";
import { VehiclesClient } from "@/views/vehiculos/vehicles-client";

export const metadata: Metadata = { title: "Vehículos" };

export default async function VehiclesPage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "vehiculos.ver")) return <NoAccess />;
  const [list, emps] = await Promise.all([listVehicles(), listEmployeeOptions()]);
  return (
    <VehiclesClient
      vehicles={list.map((v) => ({ ...v, updatedAt: v.updatedAt.toISOString() }))}
      employees={emps.map(({ id, fullName, rankName }) => ({ id, fullName, rankName }))}
      canManage={can(viewer, "vehiculos.gestionar")}
    />
  );
}
