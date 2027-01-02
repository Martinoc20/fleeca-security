import "server-only";
import { z } from "zod";
import { badRequest, handler, notFound, parseJson, requireViewer, zUuid } from "@/controllers/base/http";
import { logAudit } from "@/models/audit.model";
import * as Academy from "@/models/academy.model";
import * as Divisions from "@/models/divisions.model";
import { checkAttachments } from "@/controllers/validators/files";
import { storeFiles } from "@/models/file.model";

async function requireAcademyManager(req:Request) {
 const viewer=await requireViewer(req);
 if(viewer.permissions.includes("academy.gestionar")) return viewer;
 if(viewer.employee) {
  const membership=await Divisions.getEmployeeDivisionMembershipByCode("IFA",viewer.employee.id);
  if(membership?.status==="activo"&&Array.isArray(membership.permissions)&&membership.permissions.includes("academy.manage")) return viewer;
 }
 throw badRequest("Necesitas el rango autorizado de Instructors Fleeca Academy para administrar la academia.");
}

const courseSchema = z.object({
  code: z.string().trim().regex(/^FKA-[0-9]{3}$/),
  title: z.string().trim().min(3).max(120),
  category: z.string().trim().min(2).max(60),
  level: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10).max(2000),
  instructorType: z.enum(["taser","porra","rrhh","administrativo"]).nullable(),
});
const sessionSchema = z.object({
  courseId: zUuid,
  instructorId: zUuid.nullable(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().nullable(),
  location: z.string().trim().max(120).nullable(),
  capacity: z.number().int().min(1).max(100),
  notes: z.string().trim().max(1000).nullable(),
});
const actionSchema = z.discriminatedUnion("action", [
  z.object({action:z.literal("aprobar")}),
  z.object({action:z.literal("rechazar")}),
  z.object({action:z.literal("asistencia"),status:z.enum(["presente","ausente","justificado"]),notes:z.string().trim().max(500).nullable()}),
  z.object({action:z.literal("evaluar"),score:z.number().min(0).max(100),passed:z.boolean(),feedback:z.string().trim().max(1000).nullable()}),
]);

export const list = handler(async (req) => {
  const viewer = await requireViewer(req);
  const ifaMembership=viewer.employee?await Divisions.getEmployeeDivisionMembershipByCode("IFA",viewer.employee.id):null;
  const canManage=viewer.permissions.includes("academy.gestionar")||(ifaMembership?.status==="activo"&&Array.isArray(ifaMembership.permissions)&&ifaMembership.permissions.includes("academy.manage"));
  return Academy.listAcademyData(canManage?undefined:viewer.employee?.id);
});

export const createCourse = handler(async (req) => {
  const viewer = await requireAcademyManager(req);
  const body = await parseJson(req,courseSchema);
  const row = await Academy.createCourse({...body,createdById:viewer.userId});
  await logAudit(viewer,{action:"academy.course.create",entityType:"academy_course",entityId:row.id,summary:`Creó el curso «${body.title}»`},req);
  return {id:row.id};
});

export const updateCourse = handler<{id:string}>(async (req,{id}) => {
  zUuid.parse(id);
  const viewer = await requireAcademyManager(req);
  const body = await parseJson(req,courseSchema.omit({code:true}).extend({active:z.boolean().optional()}));
  await Academy.updateCourse(id,body);
  await logAudit(viewer,{action:"academy.course.update",entityType:"academy_course",entityId:id,summary:`Actualizó el curso «${body.title}»`},req);
  return {ok:true};
});

export const createSession = handler(async (req) => {
  const viewer = await requireAcademyManager(req);
  const body = await parseJson(req,sessionSchema);
  if(body.endsAt && new Date(body.endsAt)<=new Date(body.startsAt)) throw badRequest("La fecha de finalización debe ser posterior al inicio.");
  const row = await Academy.createSession({...body,createdById:viewer.userId});
  await logAudit(viewer,{action:"academy.session.create",entityType:"academy_session",entityId:row.id,summary:"Programó una sesión de Fleeca Academy"},req);
  return {id:row.id};
});

export const enroll = handler<{id:string}>(async (req,{id}) => {
  zUuid.parse(id);
  const viewer = await requireViewer(req);
  if(!viewer.employee) throw badRequest("Tu cuenta no está vinculada a una ficha de empleado.");
  const row = await Academy.enroll(id,viewer.employee.id);
  if(!row) throw badRequest("No hay cupos disponibles, la sesión no está abierta o ya existe tu inscripción.");
  await logAudit(viewer,{action:"academy.enrollment.create",entityType:"academy_enrollment",entityId:row.id,summary:"Solicitó una inscripción a Fleeca Academy"},req);
  return {id:row.id};
});

export const updateEnrollment = handler<{id:string}>(async (req,{id}) => {
  zUuid.parse(id);
  const viewer = await requireAcademyManager(req);
  const body = await parseJson(req,actionSchema);
  if(body.action==="aprobar" || body.action==="rechazar") {
    const ok=await Academy.reviewEnrollment(id,viewer.userId,body.action==="aprobar"?"aprobada":"rechazada");
    if(!ok) throw notFound("No se encontró la inscripción o no hay cupos.");
  } else if(body.action==="asistencia") {
    await Academy.recordAttendance(id,viewer.userId,body.status,body.notes);
  } else {
    const issued = await Academy.evaluate(id,viewer.userId,body.score,body.passed,body.feedback);
    if(!issued) throw badRequest("Para emitir una certificación, la inscripción debe estar aprobada y la asistencia registrada como presente.");
  }
  await logAudit(viewer,{action:`academy.enrollment.${body.action}`,entityType:"academy_enrollment",entityId:id,summary:`Actualizó una inscripción de Fleeca Academy (${body.action})`},req);
  return {ok:true};
});


export const uploadMaterial=handler(async(req)=>{
 const viewer=await requireAcademyManager(req);
 const form=await req.formData().catch(()=>null);
 if(!form)throw badRequest("Formulario inválido.");
 const title=String(form.get("title")??"").trim();
 const description=String(form.get("description")??"").trim();
 const courseValue=String(form.get("courseId")??"").trim();
 if(title.length<3||title.length>120)throw badRequest("El título debe tener entre 3 y 120 caracteres.");
 if(description.length>2000)throw badRequest("La descripción es demasiado larga.");
 const courseId=courseValue?zUuid.parse(courseValue):null;
 const files=form.getAll("file").filter((f):f is File=>f instanceof File);
 const checked=await checkAttachments(files);
 if(checked.length!==1)throw badRequest("Sube exactamente un archivo.");
 if(!["application/pdf","text/plain","image/png","image/jpeg","image/webp"].includes(checked[0].mimeType))throw badRequest("Formato no permitido. Usa PDF, TXT o una imagen.");
 const stored=await storeFiles(checked,"adjunto",viewer.userId);
 const row=await Academy.createMaterial({title,description,fileId:stored[0].id,courseId,createdById:viewer.userId});
 await logAudit(viewer,{action:"academy.material.upload",entityType:"academy_material",entityId:row.id,summary:`Subió material educativo: ${title}`},req);
 return {id:row.id};
});
