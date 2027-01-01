import type {Metadata} from "next";
import {requirePageViewer} from "@/controllers/base/session";
import {listDivisions,listApplicationsForLeader,listApplicationsForManagers} from "@/models/divisions.model";
import {DivisionsClient} from "@/views/divisions/divisions-client";
export const metadata:Metadata={title:"Divisiones"};
export default async function DivisionesPage(){
 const viewer=await requirePageViewer();
 const canManage=viewer.permissions.includes("configuracion.gestionar");
 const [divisions,applications]=await Promise.all([
  listDivisions(viewer.employee?.id),
  canManage?listApplicationsForManagers():viewer.employee?listApplicationsForLeader(viewer.employee.id):Promise.resolve([]),
 ]);
 return <DivisionsClient divisions={divisions as never} applications={applications as never} canManage={canManage} employeeId={viewer.employee?.id??null} hasEmployee={!!viewer.employee}/>;
}
