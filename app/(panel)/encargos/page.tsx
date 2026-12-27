import type { Metadata } from "next";
import { can, requirePageViewer } from "@/controllers/base/session";
import { listJobOrders } from "@/models/work.model";
import { listEmployeeOptions } from "@/models/employee.model";
import { listVehicleOptions } from "@/models/vehicle.model";
import { NoAccess } from "@/views/components/fleeca/ui";
import { WorkClient } from "@/views/trabajo/work-client";
export const metadata: Metadata = { title: "Encargos" };
export default async function JobOrdersPage() {
 const viewer=await requirePageViewer(); if(!can(viewer,"encargos.ver")) return <NoAccess />;
 const [rows,employees,vehicles]=await Promise.all([listJobOrders(),listEmployeeOptions(),listVehicleOptions()]);
 return <WorkClient kind="job" canManage={can(viewer,"encargos.gestionar")} rows={rows.map(r=>({id:r.id,title:r.title,description:r.description,vehicleId:r.vehicleId,vehicleLabel:r.vehicle? r.vehicle.model+" ("+r.vehicle.plate+")":null,imageFileId:r.imageFileId,performedAt:r.createdAt.toISOString(),status:r.status,participants:r.participants.map(p=>({id:p.employee.id,name:p.employee.fullName}))}))} employees={employees.map(e=>({id:e.id,name:e.fullName}))} vehicles={vehicles.map(v=>({id:v.id,name:v.model+" ("+v.plate+")"}))} />;
}
