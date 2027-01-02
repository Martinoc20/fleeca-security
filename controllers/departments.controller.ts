import "server-only";
import { z } from "zod";
import { badRequest,handler,parseJson,requirePermission,requireViewer,zUuid } from "@/controllers/base/http";
import { logAudit } from "@/models/audit.model";
import * as Departments from "@/models/departments.model";

const createSchema=z.object({code:z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,12}$/),name:z.string().trim().min(3).max(80),description:z.string().trim().max(1000).default(""),leaderEmployeeId:zUuid.nullable().default(null)});
const memberSchema=z.object({employeeId:zUuid,role:z.string().trim().min(2).max(60).default("Member")});
export const list=handler(async req=>{
 const viewer=await requirePermission(req,"departments.view");
 const departments=await Departments.listDepartments();
 const members=await Promise.all(departments.map((d:any)=>Departments.listDepartmentMembers(d.id)));
 return {departments:departments.map((d:any,i)=>({...d,members:members[i]})),canManage:viewer.permissions.includes("departments.manage")};
});
export const create=handler(async req=>{
 const viewer=await requirePermission(req,"departments.manage");
 const body=await parseJson(req,createSchema);
 const row=await Departments.createDepartment({...body,createdById:viewer.userId});
 await logAudit(viewer,{action:"department.create",entityType:"department",entityId:row.id,summary:`Creó el departamento ${body.name}`},req);
 return {id:row.id};
});
export const addMember=handler<{id:string}>(async(req,{id})=>{
 zUuid.parse(id);const viewer=await requirePermission(req,"departments.manage");const body=await parseJson(req,memberSchema);
 const row=await Departments.addDepartmentMember({departmentId:id,...body});
 if(!row)throw badRequest("No se encontró el departamento o el empleado.");
 await logAudit(viewer,{action:"department.member.add",entityType:"department_membership",entityId:row.id,summary:"Añadió un integrante a un departamento"},req);
 return {id:row.id};
});
