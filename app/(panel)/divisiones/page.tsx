import type {Metadata} from "next";
import {requirePageViewer} from "@/controllers/base/session";
import {listDivisions,listApplicationsForLeader,listApplicationsForManagers,listApplicationsForReviewer,listApplicationsForEmployee} from "@/models/divisions.model";
import {DivisionsClient} from "@/views/divisions/divisions-client";
export const metadata:Metadata={title:"Divisiones"};
export default async function DivisionesPage(){
 const viewer=await requirePageViewer();
 const canManage=viewer.permissions.includes("configuracion.gestionar");
 const [divisions,applications,myApplications]=await Promise.all([
  listDivisions(viewer.employee?.id),
  canManage?listApplicationsForManagers():viewer.employee?Promise.all([listApplicationsForLeader(viewer.employee.id),listApplicationsForReviewer(viewer.employee.id)]).then(groups=>Array.from(new Map(groups.flat().map((a:any)=>[a.id,a])).values())):Promise.resolve([]),
  viewer.employee?listApplicationsForEmployee(viewer.employee.id):Promise.resolve([]),
 ]);
 return <DivisionsClient divisions={divisions as never} applications={applications as never} myApplications={myApplications as never} canManage={canManage} employeeId={viewer.employee?.id??null} hasEmployee={!!viewer.employee}/>;
}
