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
      INSERT INTO division_memberships(division_id,employee_id,rank_id)
      SELECT o.division_id,reviewed.employee_id,
        (SELECT dr.id FROM division_ranks dr WHERE dr.division_id=o.division_id ORDER BY dr.position DESC LIMIT 1)
      FROM reviewed JOIN division_oppositions o ON o.id=reviewed.opposition_id
      ON CONFLICT(division_id,employee_id) DO UPDATE SET status='activo',rank_id=COALESCE(division_memberships.rank_id,EXCLUDED.rank_id)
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


export async function getDivisionWorkspace(divisionId:string) {
  const [division,members,ranks,manuals,announcements,records,history] = await Promise.all([
    db.execute(sql`SELECT d.*,e.full_name AS leader_name FROM divisions d LEFT JOIN employees e ON e.id=d.leader_employee_id WHERE d.id=${divisionId} AND d.active=true LIMIT 1`),
    db.execute(sql`SELECT m.id,m.status,m.joined_at,e.id AS employee_id,e.full_name,e.discord_username,e.status AS employee_status,dr.id AS rank_id,dr.name AS rank_name,dr.position AS rank_position
      FROM division_memberships m JOIN employees e ON e.id=m.employee_id LEFT JOIN division_ranks dr ON dr.id=m.rank_id
      WHERE m.division_id=${divisionId} ORDER BY dr.position NULLS LAST,e.full_name`),
    db.execute(sql`SELECT id,name,position,permissions FROM division_ranks WHERE division_id=${divisionId} ORDER BY position`),
    db.execute(sql`SELECT dm.id,dm.file_id,dm.title,dm.version,dm.is_current,dm.created_at,f.name AS file_name,f.mime_type
      FROM division_manuals dm JOIN files f ON f.id=dm.file_id WHERE dm.division_id=${divisionId} ORDER BY dm.created_at DESC`),
    db.execute(sql`SELECT a.id,a.title,a.body,a.pinned,a.created_at,u.name AS author_name FROM division_announcements a LEFT JOIN "user" u ON u.id=a.created_by_id WHERE a.division_id=${divisionId} ORDER BY a.pinned DESC,a.created_at DESC LIMIT 50`),
    db.execute(sql`SELECT id,record_type,title,description,status,payload,created_at FROM division_records WHERE division_id=${divisionId} ORDER BY created_at DESC LIMIT 100`),
    db.execute(sql`SELECT id,actor_name,action,summary,metadata,created_at FROM audit_logs WHERE metadata->>'divisionId'=${divisionId} ORDER BY created_at DESC LIMIT 100`),
  ]);
  return {division:division.rows[0]??null,members:members.rows,ranks:ranks.rows,manuals:manuals.rows,announcements:announcements.rows,records:records.rows,history:history.rows};
}

export async function getDivisionMembership(divisionId:string,employeeId:string) {
  const r=await db.execute(sql`SELECT m.id,m.status,dr.id AS rank_id,dr.name AS rank_name,dr.position AS rank_position,dr.permissions
    FROM division_memberships m LEFT JOIN division_ranks dr ON dr.id=m.rank_id
    WHERE m.division_id=${divisionId} AND m.employee_id=${employeeId} LIMIT 1`);
  return r.rows[0] as {id:string;status:string;rank_id:string|null;rank_name:string|null;rank_position:number|null;permissions:string[]}|undefined;
}

export async function updateDivisionMember(divisionId:string,employeeId:string,values:{rankId?:string|null;status?:"activo"|"suspendido"|"retirado"}) {
  if(values.rankId!==undefined) {
    const r=await db.execute(sql`UPDATE division_memberships m SET rank_id=${values.rankId} FROM division_ranks dr
      WHERE m.division_id=${divisionId} AND m.employee_id=${employeeId} AND dr.id=${values.rankId} AND dr.division_id=m.division_id RETURNING m.id`);
    return r.rows.length>0;
  }
  if(values.status) {
    const r=await db.execute(sql`UPDATE division_memberships SET status=${values.status} WHERE division_id=${divisionId} AND employee_id=${employeeId} RETURNING id`);
    return r.rows.length>0;
  }
  return false;
}

export async function updateDivisionRankPermissions(divisionId:string,rankId:string,permissions:string[]) {
  const r=await db.execute(sql`UPDATE division_ranks SET permissions=${JSON.stringify(permissions)}::jsonb WHERE id=${rankId} AND division_id=${divisionId} RETURNING id`);
  return r.rows.length>0;
}

export async function createDivisionAnnouncement(v:{divisionId:string;title:string;body:string;pinned:boolean;createdById:string}) {
  const r=await db.execute(sql`INSERT INTO division_announcements(division_id,title,body,pinned,created_by_id) VALUES(${v.divisionId},${v.title},${v.body},${v.pinned},${v.createdById}) RETURNING id`);
  return r.rows[0] as {id:string};
}

export async function createDivisionRecord(v:{divisionId:string;recordType:string;title:string;description:string;status:string;payload:Record<string,unknown>;createdById:string}) {
  const r=await db.execute(sql`INSERT INTO division_records(division_id,record_type,title,description,status,payload,created_by_id)
    VALUES(${v.divisionId},${v.recordType},${v.title},${v.description},${v.status},${JSON.stringify(v.payload)}::jsonb,${v.createdById}) RETURNING id`);
  return r.rows[0] as {id:string};
}

export async function setCurrentDivisionManual(v:{divisionId:string;fileId:string;title:string;version:string;uploadedById:string}) {
  await transaction(async tx=>{
    await tx.execute(sql`UPDATE division_manuals SET is_current=false WHERE division_id=${v.divisionId} AND is_current=true`);
    await tx.execute(sql`INSERT INTO division_manuals(division_id,file_id,title,version,is_current,uploaded_by_id)
      VALUES(${v.divisionId},${v.fileId},${v.title},${v.version},true,${v.uploadedById})`);
  });
}


export async function getEmployeeDivisionMembershipByCode(code:string,employeeId:string) {
 const r=await db.execute(sql`SELECT m.id,m.status,dr.id AS rank_id,dr.name AS rank_name,dr.position AS rank_position,dr.permissions,d.id AS division_id
   FROM divisions d JOIN division_memberships m ON m.division_id=d.id
   LEFT JOIN division_ranks dr ON dr.id=m.rank_id
   WHERE d.code=${code} AND d.active=true AND m.employee_id=${employeeId} LIMIT 1`);
 return r.rows[0] as {id:string;status:string;rank_id:string|null;rank_name:string|null;rank_position:number|null;permissions:string[];division_id:string}|undefined;
}


export async function listApplicationsForReviewer(employeeId:string) {
 const r=await db.execute(sql`SELECT a.*,e.full_name AS employee_name,e.discord_username,o.title AS opposition_title,d.code AS division_code,
   (SELECT COALESCE(json_agg(json_build_object('id',f.file_id,'name',fl.name,'mime_type',fl.mime_type)), '[]'::json) FROM division_application_files f JOIN files fl ON fl.id=f.file_id WHERE f.application_id=a.id) AS attachments
   FROM division_applications a JOIN employees e ON e.id=a.employee_id JOIN division_oppositions o ON o.id=a.opposition_id JOIN divisions d ON d.id=o.division_id
   WHERE EXISTS (SELECT 1 FROM division_memberships m JOIN division_ranks dr ON dr.id=m.rank_id
     WHERE m.division_id=d.id AND m.employee_id=${employeeId} AND m.status='activo' AND dr.permissions @> '["applications.review"]'::jsonb)
   ORDER BY a.created_at DESC`);
 return r.rows;
}


export async function canAccessDivisionManual(fileId:string,employeeId:string) {
 const r=await db.execute(sql`SELECT 1 FROM division_manuals dm JOIN divisions d ON d.id=dm.division_id
   WHERE dm.file_id=${fileId} AND (d.leader_employee_id=${employeeId} OR EXISTS(
     SELECT 1 FROM division_memberships m WHERE m.division_id=d.id AND m.employee_id=${employeeId} AND m.status='activo'
   )) LIMIT 1`);
 return r.rows.length>0;
}


export async function setDivisionLeader(divisionId:string,employeeId:string|null) {
 const r=await db.execute(sql`UPDATE divisions SET leader_employee_id=${employeeId},updated_at=now() WHERE id=${divisionId} AND active=true RETURNING id`);
 return r.rows.length>0;
}


export async function listDivisionInstructorOptions(code:string) {
 const r=await db.execute(sql`SELECT e.id,e.full_name,e.instructor_types,dr.name AS division_rank
   FROM divisions d JOIN division_memberships m ON m.division_id=d.id
   JOIN employees e ON e.id=m.employee_id LEFT JOIN division_ranks dr ON dr.id=m.rank_id
   WHERE d.code=${code} AND d.active=true AND m.status='activo'
   ORDER BY dr.position,e.full_name`);
 return r.rows;
}
