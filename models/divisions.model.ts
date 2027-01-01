import "server-only";
import { sql } from "drizzle-orm";
import { db, transaction } from "@/models/db";

export async function listDivisions(employeeId?:string) {
  const r=await db.execute(sql`
    SELECT d.*,
      e.full_name AS leader_name,
      (SELECT count(*)::int FROM division_memberships m WHERE m.division_id=d.id AND m.status='activo') AS member_count,
      (SELECT row_to_json(o) FROM division_oppositions o WHERE o.division_id=d.id AND o.status='abierta' AND (o.closes_at IS NULL OR o.closes_at>now()) ORDER BY o.created_at DESC LIMIT 1) AS open_opposition,
      ${employeeId ? sql`EXISTS(SELECT 1 FROM division_memberships m WHERE m.division_id=d.id AND m.employee_id=${employeeId} AND m.status='activo')` : sql`false`} AS is_member
    FROM divisions d LEFT JOIN employees e ON e.id=d.leader_employee_id
    WHERE d.active=true ORDER BY d.code
  `);
  return r.rows;
}
export async function createOpposition(v:{divisionId:string;title:string;description:string;requirements:string;createdById:string;formSchema?:{id:string;label:string;required:boolean}[]}) {
  const r=await db.execute(sql`INSERT INTO division_oppositions(division_id,title,description,requirements,form_schema,created_by_id) VALUES(${v.divisionId},${v.title},${v.description},${v.requirements},${JSON.stringify(v.formSchema??[])}::jsonb,${v.createdById}) RETURNING id`);
  return r.rows[0] as {id:string};
}
export async function getOpenOppositionForm(oppositionId:string) {
 const r=await db.execute(sql`SELECT form_schema FROM division_oppositions WHERE id=${oppositionId} AND status='abierta' AND (closes_at IS NULL OR closes_at>now()) LIMIT 1`);
 return (r.rows[0] as {form_schema:{id:string;label:string;required:boolean}[]}|undefined)?.form_schema??null;
}
export async function applyToOpposition(v:{oppositionId:string;employeeId:string;answers:Record<string,string>;fileIds?:string[]}, existingTx?: import("@/models/db").Tx) {
  const run=async (tx:import("@/models/db").Tx)=>{
    const r=await tx.execute(sql`INSERT INTO division_applications(opposition_id,employee_id,answers)
      SELECT o.id,${v.employeeId},${JSON.stringify(v.answers)}::jsonb FROM division_oppositions o
      WHERE o.id=${v.oppositionId} AND o.status='abierta' AND (o.closes_at IS NULL OR o.closes_at>now())
      ON CONFLICT(opposition_id,employee_id) DO NOTHING RETURNING id`);
    const row=r.rows[0] as {id:string}|undefined;
    if(!row) return undefined;
    for(const fileId of v.fileIds??[]) await tx.execute(sql`INSERT INTO division_application_files(application_id,file_id) VALUES(${row.id},${fileId}) ON CONFLICT DO NOTHING`);
    return row;
  };
  return existingTx ? run(existingTx) : transaction(run);
}
export async function attachFilesToApplication(applicationId:string,fileIds:string[],tx:import("@/models/db").Tx) {
 for(const fileId of fileIds) await tx.execute(sql`INSERT INTO division_application_files(application_id,file_id) VALUES(${applicationId},${fileId}) ON CONFLICT DO NOTHING`);
}
export async function listApplicationsForEmployee(employeeId:string) {
 const r=await db.execute(sql`SELECT a.id,a.status,a.review_note,a.created_at,o.title AS opposition_title,d.code AS division_code,d.name AS division_name,
 (SELECT count(*)::int FROM division_application_files f WHERE f.application_id=a.id) AS attachment_count
 FROM division_applications a JOIN division_oppositions o ON o.id=a.opposition_id JOIN divisions d ON d.id=o.division_id
 WHERE a.employee_id=${employeeId} ORDER BY a.created_at DESC`);
 return r.rows;
}
export async function getDivisionApplicationReviewerUserId(fileId:string) {
 const r=await db.execute(sql`SELECT u.id AS user_id FROM division_application_files f
 JOIN division_applications a ON a.id=f.application_id JOIN division_oppositions o ON o.id=a.opposition_id
 JOIN divisions d ON d.id=o.division_id JOIN employees e ON e.id=d.leader_employee_id JOIN "user" u ON u.id=e.user_id
 WHERE f.file_id=${fileId} LIMIT 1`);
 return (r.rows[0] as {user_id:string}|undefined)?.user_id??null;
}
export async function listApplicationsForManagers() {
  const r=await db.execute(sql`SELECT a.*,e.full_name AS employee_name,e.discord_username,o.title AS opposition_title,d.code AS division_code,(SELECT COALESCE(json_agg(json_build_object('id',f.file_id,'name',fl.name,'mime_type',fl.mime_type)), '[]'::json) FROM division_application_files f JOIN files fl ON fl.id=f.file_id WHERE f.application_id=a.id) AS attachments
    FROM division_applications a JOIN employees e ON e.id=a.employee_id JOIN division_oppositions o ON o.id=a.opposition_id JOIN divisions d ON d.id=o.division_id
    ORDER BY a.created_at DESC`);
  return r.rows;
}
export async function reviewApplication(v:{id:string;status:"aceptada"|"rechazada";reviewerId:string;note:string|null}) {
  if(v.status==="aceptada") {
    const r=await db.execute(sql`WITH reviewed AS (
      UPDATE division_applications SET status='aceptada',review_note=${v.note},reviewed_by_id=${v.reviewerId},reviewed_at=now()
      WHERE id=${v.id} AND status='pendiente' RETURNING opposition_id,employee_id
    ), joined AS (
      INSERT INTO division_memberships(division_id,employee_id)
      SELECT o.division_id,reviewed.employee_id FROM reviewed JOIN division_oppositions o ON o.id=reviewed.opposition_id
      ON CONFLICT(division_id,employee_id) DO UPDATE SET status='activo'
      RETURNING id
    ) SELECT id FROM joined`);
    return r.rows.length>0;
  }
  const r=await db.execute(sql`UPDATE division_applications SET status='rechazada',review_note=${v.note},reviewed_by_id=${v.reviewerId},reviewed_at=now() WHERE id=${v.id} AND status='pendiente' RETURNING id`);
  return r.rows.length>0;
}

export async function isDivisionLeader(divisionId:string,employeeId:string) {
 const r=await db.execute(sql`SELECT 1 FROM divisions WHERE id=${divisionId} AND leader_employee_id=${employeeId} AND active=true LIMIT 1`);
 return r.rows.length>0;
}
export async function listApplicationsForLeader(employeeId:string) {
 const r=await db.execute(sql`SELECT a.*,e.full_name AS employee_name,e.discord_username,o.title AS opposition_title,d.code AS division_code,(SELECT COALESCE(json_agg(json_build_object('id',f.file_id,'name',fl.name,'mime_type',fl.mime_type)), '[]'::json) FROM division_application_files f JOIN files fl ON fl.id=f.file_id WHERE f.application_id=a.id) AS attachments
 FROM division_applications a JOIN employees e ON e.id=a.employee_id JOIN division_oppositions o ON o.id=a.opposition_id JOIN divisions d ON d.id=o.division_id
 WHERE d.leader_employee_id=${employeeId} ORDER BY a.created_at DESC`);
 return r.rows;
}
