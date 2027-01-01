import type {Metadata} from "next";
import {requirePageViewer} from "@/controllers/base/session";
import {listDivisions} from "@/models/divisions.model";
import {DivisionsClient} from "@/views/divisions/divisions-client";
export const metadata:Metadata={title:"Divisiones"};
export default async function DivisionesPage(){
 const viewer=await requirePageViewer();
 const divisions=await listDivisions(viewer.employee?.id);
 return <DivisionsClient divisions={divisions as never} canManage={viewer.permissions.includes("configuracion.gestionar")} employeeId={viewer.employee?.id??null} hasEmployee={!!viewer.employee}/>;
}
