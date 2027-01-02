import type {Metadata} from "next";
import {can,requirePageViewer} from "@/controllers/base/session";
import {NoAccess} from "@/views/components/fleeca/ui";
import {listEmployeeOptions} from "@/models/employee.model";
import {listDepartments,listDepartmentMembers} from "@/models/departments.model";
import {DepartmentsClient} from "@/views/departments/departments-client";
export const metadata:Metadata={title:"Departamentos"};
export default async function DepartmentsPage(){
 const viewer=await requirePageViewer();if(!can(viewer,"departments.view"))return <NoAccess/>;
 const rows=await listDepartments();
 const members=await Promise.all(rows.map((d:any)=>listDepartmentMembers(d.id)));
 const employees=can(viewer,"departments.manage")?await listEmployeeOptions():[];
 return <DepartmentsClient initial={rows.map((d:any,i)=>({...d,members:members[i]})) as never} employees={employees.map((e:any)=>({id:e.id,fullName:e.fullName}))} canManage={can(viewer,"departments.manage")}/>;
}
