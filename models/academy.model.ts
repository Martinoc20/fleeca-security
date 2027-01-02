import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/models/db";

export async function listAcademyData(employeeId?: string) {
  const [courses, sessions, enrollments, certifications, materials] = await Promise.all([
    db.execute(sql`SELECT c.*, (SELECT count(*)::int FROM academy_sessions s WHERE s.course_id=c.id AND s.status <> 'cancelada') AS session_count FROM academy_courses c ORDER BY c.active DESC, c.title`),
    db.execute(sql`SELECT s.*, c.code AS course_code, c.title AS course_title, e.full_name AS instructor_name, (SELECT count(*)::int FROM academy_enrollments en WHERE en.session_id=s.id AND en.status='aprobada') AS enrolled_count FROM academy_sessions s JOIN academy_courses c ON c.id=s.course_id LEFT JOIN employees e ON e.id=s.instructor_id WHERE s.status <> 'cancelada' ORDER BY s.starts_at`),
    employeeId
      ? db.execute(sql`SELECT en.*, s.starts_at, s.ends_at, c.code AS course_code, c.title AS course_title, a.status AS attendance_status, ev.score, ev.passed, cert.code AS certification_code, cert.status AS certification_status FROM academy_enrollments en JOIN academy_sessions s ON s.id=en.session_id JOIN academy_courses c ON c.id=s.course_id LEFT JOIN academy_attendance a ON a.enrollment_id=en.id LEFT JOIN academy_evaluations ev ON ev.enrollment_id=en.id LEFT JOIN academy_certifications cert ON cert.enrollment_id=en.id WHERE en.employee_id=${employeeId} ORDER BY s.starts_at DESC`)
      : db.execute(sql`SELECT en.*, s.starts_at, s.ends_at, c.code AS course_code, c.title AS course_title, e.full_name AS employee_name, a.status AS attendance_status, ev.score, ev.passed, cert.code AS certification_code, cert.status AS certification_status FROM academy_enrollments en JOIN academy_sessions s ON s.id=en.session_id JOIN academy_courses c ON c.id=s.course_id JOIN employees e ON e.id=en.employee_id LEFT JOIN academy_attendance a ON a.enrollment_id=en.id LEFT JOIN academy_evaluations ev ON ev.enrollment_id=en.id LEFT JOIN academy_certifications cert ON cert.enrollment_id=en.id ORDER BY s.starts_at DESC`),
    employeeId
      ? db.execute(sql`SELECT cert.*, c.title AS course_title, c.code AS course_code, s.starts_at FROM academy_certifications cert JOIN academy_enrollments en ON en.id=cert.enrollment_id JOIN academy_sessions s ON s.id=en.session_id JOIN academy_courses c ON c.id=s.course_id WHERE en.employee_id=${employeeId} ORDER BY cert.issued_at DESC`)
      : db.execute(sql`SELECT cert.*, c.title AS course_title, c.code AS course_code, s.starts_at, e.full_name AS employee_name FROM academy_certifications cert JOIN academy_enrollments en ON en.id=cert.enrollment_id JOIN academy_sessions s ON s.id=en.session_id JOIN academy_courses c ON c.id=s.course_id JOIN employees e ON e.id=en.employee_id ORDER BY cert.issued_at DESC`),
    db.execute(sql`SELECT m.*,f.name AS file_name,f.mime_type,c.title AS course_title FROM academy_materials m JOIN files f ON f.id=m.file_id LEFT JOIN academy_courses c ON c.id=m.course_id ORDER BY m.created_at DESC`),
  ]);
  return { courses: courses.rows, sessions: sessions.rows, enrollments: enrollments.rows, certifications: certifications.rows, materials: materials.rows };
}

export async function createCourse(v: {code:string;title:string;category:string;level:string;description:string;instructorType:string|null;createdById:string}) {
  const r = await db.execute(sql`INSERT INTO academy_courses (code,title,category,level,description,instructor_type,created_by_id) VALUES (${v.code},${v.title},${v.category},${v.level},${v.description},${v.instructorType},${v.createdById}) RETURNING id`);
  return r.rows[0] as {id:string};
}
export async function updateCourse(id:string,v:{title:string;category:string;level:string;description:string;instructorType:string|null;active?:boolean}) {
  await db.execute(sql`UPDATE academy_courses SET title=${v.title},category=${v.category},level=${v.level},description=${v.description},instructor_type=${v.instructorType},active=COALESCE(${v.active ?? null},active),updated_at=now() WHERE id=${id}`);
}
export async function createSession(v:{courseId:string;instructorId:string|null;startsAt:string;endsAt:string|null;location:string|null;capacity:number;notes:string|null;createdById:string}) {
  const r=await db.execute(sql`INSERT INTO academy_sessions (course_id,instructor_id,starts_at,ends_at,location,capacity,notes,created_by_id) VALUES (${v.courseId},${v.instructorId},${v.startsAt},${v.endsAt},${v.location},${v.capacity},${v.notes},${v.createdById}) RETURNING id`);
  return r.rows[0] as {id:string};
}
export async function enroll(sessionId:string,employeeId:string) {
  const r=await db.execute(sql`INSERT INTO academy_enrollments (session_id,employee_id) SELECT ${sessionId},${employeeId} WHERE (SELECT count(*) FROM academy_enrollments WHERE session_id=${sessionId} AND status='aprobada') < (SELECT capacity FROM academy_sessions WHERE id=${sessionId} AND status='programada') ON CONFLICT (session_id,employee_id) DO NOTHING RETURNING id`);
  return r.rows[0] as {id:string}|undefined;
}
export async function reviewEnrollment(id:string,reviewerId:string,status:"aprobada"|"rechazada") {
  if(status==="aprobada") {
    const r=await db.execute(sql`UPDATE academy_enrollments en SET status=${status},reviewed_by_id=${reviewerId},reviewed_at=now() FROM academy_sessions s WHERE en.id=${id} AND s.id=en.session_id AND s.status='programada' AND (SELECT count(*) FROM academy_enrollments x WHERE x.session_id=s.id AND x.status='aprobada' AND x.id<>en.id)<s.capacity RETURNING en.id`);
    return r.rows.length>0;
  }
  const r=await db.execute(sql`UPDATE academy_enrollments SET status=${status},reviewed_by_id=${reviewerId},reviewed_at=now() WHERE id=${id} RETURNING id`);
  return r.rows.length>0;
}
export async function recordAttendance(id:string,actorId:string,status:"presente"|"ausente"|"justificado",notes:string|null) {
  await db.execute(sql`INSERT INTO academy_attendance (enrollment_id,status,notes,recorded_by_id) VALUES (${id},${status},${notes},${actorId}) ON CONFLICT (enrollment_id) DO UPDATE SET status=EXCLUDED.status,notes=EXCLUDED.notes,recorded_by_id=EXCLUDED.recorded_by_id,recorded_at=now()`);
}
export async function evaluate(id:string,actorId:string,score:number,passed:boolean,feedback:string|null) {
  if(passed) {
    const eligible=await db.execute(sql`SELECT en.id FROM academy_enrollments en JOIN academy_attendance a ON a.enrollment_id=en.id WHERE en.id=${id} AND en.status='aprobada' AND a.status='presente' LIMIT 1`);
    if(!eligible.rows.length) return false;
  }
  await db.execute(sql`INSERT INTO academy_evaluations (enrollment_id,score,passed,feedback,evaluated_by_id) VALUES (${id},${score},${passed},${feedback},${actorId}) ON CONFLICT (enrollment_id) DO UPDATE SET score=EXCLUDED.score,passed=EXCLUDED.passed,feedback=EXCLUDED.feedback,evaluated_by_id=EXCLUDED.evaluated_by_id,evaluated_at=now()`);
  if(passed) {
    const code=`FKA-${new Date().getFullYear()}-${id.replaceAll("-","").slice(0,8).toUpperCase()}`;
    await db.execute(sql`INSERT INTO academy_certifications (enrollment_id,code,issued_by_id) VALUES (${id},${code},${actorId}) ON CONFLICT (enrollment_id) DO NOTHING`);
  } else {
    await db.execute(sql`UPDATE academy_certifications SET status='revocada' WHERE enrollment_id=${id}`);
  }
  return true;
}


export async function createMaterial(v:{title:string;description:string;fileId:string;courseId:string|null;createdById:string}) {
 const r=await db.execute(sql`INSERT INTO academy_materials(title,description,file_id,course_id,created_by_id)
  VALUES(${v.title},${v.description},${v.fileId},${v.courseId},${v.createdById}) RETURNING id`);
 return r.rows[0] as {id:string};
}
export async function canAccessAcademyMaterial(fileId:string) {
 const r=await db.execute(sql`SELECT 1 FROM academy_materials WHERE file_id=${fileId} LIMIT 1`);
 return r.rows.length>0;
}
