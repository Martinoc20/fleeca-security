import "server-only";
import { z } from "zod";
import { handler, parseJson, requireViewer, badRequest, zUuid } from "@/controllers/base/http";
import * as Divisions from "@/models/divisions.model";
import { logAudit } from "@/models/audit.model";
import { checkAttachments } from "@/controllers/validators/files";
import { storeFiles } from "@/models/file.model";
import { transaction } from "@/models/db";

const oppositionSchema=z.object({divisionId:zUuid,title:z.string().trim().min(3).max(120),description:z.string().trim().min(10).max(2000),requirements:z.string().trim().max(2000),formSchema:z.array(z.object({id:z.string().min(1).max(40),label:z.string().trim().min(2).max(120),required:z.boolean().default(true)})).max(8).default([])});
const applicationSchema=z.object({answers:z.record(z.string(),z.string().max(2000)).default({})});
const reviewSchema=z.object({status:z.enum(["aceptada","rechazada"]),note:z.string().trim().max(1000).nullable()});
export const list=handler(async req=>{
 const viewer=await requireViewer(req);
 return {divisions:await Divisions.listDivisions(viewer.employee?.id),applications:viewer.permissions.includes("configuracion.gestionar")?await Divisions.listApplicationsForManagers():viewer.employee?await Divisions.listApplicationsForLeader(viewer.employee.id):[]};
});
export const createOpposition=handler(async req=>{
 const viewer=await requireViewer(req);
 const body=await parseJson(req,oppositionSchema);
 const isAdmin=viewer.permissions.includes("configuracion.gestionar");
 const isLeader=!!viewer.employee && await Divisions.isDivisionLeader(body.divisionId,viewer.employee.id);
 if(!isAdmin&&!isLeader) throw badRequest("Solo la Cúpula o el líder de esta división pueden abrir oposiciones.");
 const row=await Divisions.createOpposition({...body,createdById:viewer.userId});
 await logAudit(viewer,{action:"division.opposition.create",entityType:"division_opposition",entityId:row.id,summary:"Abrió una convocatoria de división"},req);
 return {id:row.id};
});
export const myApplications=handler(async req=>{
 const viewer=await requireViewer(req);
 if(!viewer.employee) return {applications:[]};
 return {applications:await Divisions.listApplicationsForEmployee(viewer.employee.id)};
});
export const apply=handler<{id:string}>(async(req,{id})=>{
 zUuid.parse(id);
 const viewer=await requireViewer(req);
 if(!viewer.employee) throw badRequest("Tu cuenta no está vinculada a una ficha de empleado.");
 const form=await req.formData().catch(()=>null);
 if(!form) throw badRequest("Formulario inválido.");
 let answers:Record<string,string>={};
 try { answers=applicationSchema.parse({answers:JSON.parse(String(form.get("answers")??"{}"))}).answers; }
 catch { throw badRequest("Revisa las respuestas del formulario."); }
 const schema=await Divisions.getOpenOppositionForm(id);
 if(!schema) throw badRequest("La convocatoria está cerrada o no existe.");
 for(const question of schema) if(question.required&&!String(answers[question.id]??"").trim()) throw badRequest(`Completa el campo: ${question.label}.`);
 const attachments=await checkAttachments(form.getAll("files").filter((f):f is File=>f instanceof File));
 if(attachments.some(f=>!["image/png","image/jpeg","image/gif","image/webp","application/pdf"].includes(f.mimeType))) throw badRequest("Solo puedes adjuntar imágenes o PDF.");
 const result=await transaction(async tx=>{
  const created=await Divisions.applyToOpposition({oppositionId:id,employeeId:viewer.employee!.id,answers},tx);
  if(!created) return undefined;
  const stored=await storeFiles(attachments,"adjunto",viewer.userId,tx);
  await Divisions.attachFilesToApplication(created.id,stored.map(f=>f.id),tx);
  return created;
 });
 if(!result) throw badRequest("La convocatoria está cerrada o ya enviaste una solicitud.");
 await logAudit(viewer,{action:"division.application.create",entityType:"division_application",entityId:result.id,summary:"Envió una solicitud para ingresar a una división",metadata:{attachments:attachments.length}},req);
 return {id:result.id};
});
export const review=handler<{id:string}>(async(req,{id})=>{
 zUuid.parse(id);
 const viewer=await requireViewer(req);
 const body=await parseJson(req,reviewSchema);
 const applications=viewer.permissions.includes("configuracion.gestionar")?await Divisions.listApplicationsForManagers():viewer.employee?await Divisions.listApplicationsForLeader(viewer.employee.id):[];
 if(!applications.some((a:any)=>a.id===id)) throw badRequest("No tienes permisos para revisar esta solicitud.");
 const ok=await Divisions.reviewApplication({id,status:body.status,reviewerId:viewer.userId,note:body.note});
 if(!ok) throw badRequest("La solicitud ya fue revisada o no existe.");
 await logAudit(viewer,{action:"division.application.review",entityType:"division_application",entityId:id,summary:`Revisó una solicitud de división: ${body.status}`},req);
 return {ok:true};
});
