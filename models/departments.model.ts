import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/models/db";

export async function listDepartments() {
 const r=await db.execute(sql`SELECT d.*,e.full_name AS leader_name,
  (SELECT count(*)::int FROM department_memberships m WHERE m.department_id=d.id AND m.status='activo') AS member_count
  FROM departments d LEFT JOIN employees e ON e.id=d.leader_employee_id WHERE d.active=true ORDER BY d.name`);
 return r.rows;
}
export async function listDepartmentMembers(departmentId:string) {
 const r=await db.execute(sql`SELECT m.id,m.role,m.status,m.joined_at,e.id AS employee_id,e.full_name,e.discord_username
  FROM department_memberships m JOIN employees e ON e.id=m.employee_id WHERE m.department_id=${departmentId} ORDER BY m.status,e.full_name`);
 return r.rows;
}
export async function createDepartment(v:{code:string;name:string;description:string;leaderEmployeeId:string|null;createdById:string}) {
 const r=await db.execute(sql`INSERT INTO departments(code,name,description,leader_employee_id,created_by_id) VALUES(${v.code},${v.name},${v.description},${v.leaderEmployeeId},${v.createdById}) RETURNING id`);
 return r.rows[0] as {id:string};
}
export async function addDepartmentMember(v:{departmentId:string;employeeId:string;role:string}) {
 const r=await db.execute(sql`INSERT INTO department_memberships(department_id,employee_id,role) SELECT d.id,e.id,${v.role} FROM departments d JOIN employees e ON e.id=${v.employeeId} WHERE d.id=${v.departmentId} AND d.active=true ON CONFLICT(department_id,employee_id) DO UPDATE SET role=EXCLUDED.role,status='activo' RETURNING id`);
 return r.rows[0] as {id:string}|undefined;
}
export async function updateDepartmentMember(v:{departmentId:string;employeeId:string;role?:string;status?:"activo"|"suspendido"|"retirado"}) {
 const r=await db.execute(sql`UPDATE department_memberships SET role=COALESCE(${v.role??null},role),status=COALESCE(${v.status??null},status) WHERE department_id=${v.departmentId} AND employee_id=${v.employeeId} RETURNING id`);
 return r.rows.length>0;
}
