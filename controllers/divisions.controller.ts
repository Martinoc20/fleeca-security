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
 const applications=viewer.permissions.includes("configuracion.gestionar")?await Divisions.listApplicationsForManagers():viewer.employee?await Promise.all([Divisions.listApplicationsForLeader(viewer.employee.id),Divisions.listApplicationsForReviewer(viewer.employee.id)]).then(groups=>Array.from(new Map(groups.flat().map((a:any)=>[a.id,a])).values())):[];
 return {divisions:await Divisions.listDivisions(viewer.employee?.id),applications};
});
export const createOpposition=handler(async req=>{
 const viewer=await requireViewer(req);
 const body=await parseJson(req,oppositionSchema);
 const isAdmin=viewer.permissions.includes("configuracion.gestionar");
 const isLeader=!!viewer.employee && await Divisions.isDivisionLeader(body.divisionId,viewer.employee.id);
 if(!isAdmin&&!isLeader) throw badRequest("Solo la Cúpula o el líder de esta división pueden abrir oposiciones.");
 const row=await Divisions.createOpposition({...body,createdById:viewer.userId});
 await logAudit(viewer,{action:"division.opposition.create",entityType:"division_opposition",entityId:row.id,summary:"Abrió una convocatoria de división",metadata:{divisionId:body.divisionId}},req);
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
 const applications=viewer.permissions.includes("configuracion.gestionar")?await Divisions.listApplicationsForManagers():viewer.employee?await Promise.all([Divisions.listApplicationsForLeader(viewer.employee.id),Divisions.listApplicationsForReviewer(viewer.employee.id)]).then(groups=>groups.flat()):[];
 if(!applications.some((a:any)=>a.id===id)) throw badRequest("No tienes permisos para revisar esta solicitud.");
 const ok=await Divisions.reviewApplication({id,status:body.status,reviewerId:viewer.userId,note:body.note});
 if(!ok) throw badRequest("La solicitud ya fue revisada o no existe.");
 await logAudit(viewer,{action:"division.application.review",entityType:"division_application",entityId:id,summary:`Revisó una solicitud de división: ${body.status}`},req);
 return {ok:true};
});


const memberChangeSchema=z.object({
 employeeId:zUuid,
 rankId:zUuid.optional(),
 status:z.enum(["activo","suspendido","retirado"]).optional(),
}).refine(v=>v.rankId!==undefined||v.status!==undefined);
const rankPermissionSchema=z.object({rankId:zUuid,permissions:z.array(z.string().min(1).max(80)).max(30)});
const announcementSchema=z.object({title:z.string().trim().min(3).max(120),body:z.string().trim().min(5).max(5000),pinned:z.boolean().default(false)});
const recordSchema=z.object({
 recordType:z.enum(["assignment","activity","event","training","schedule","availability","design"]),
 title:z.string().trim().min(3).max(120),
 description:z.string().trim().max(3000).default(""),
 status:z.string().trim().min(1).max(40).default("open"),
 payload:z.record(z.string(),z.unknown()).default({}),
});

async function divisionAccess(viewer:Awaited<ReturnType<typeof requireViewer>>,divisionId:string,permission:string) {
 const workspace=await Divisions.getDivisionWorkspace(divisionId);
 if(!workspace.division) throw badRequest("La división no existe o está inactiva.");
 if(viewer.permissions.includes("configuracion.gestionar") || workspace.division.leader_employee_id===viewer.employee?.id) return {workspace,allowed:true};
 if(!viewer.employee) return {workspace,allowed:false};
 const membership=await Divisions.getDivisionMembership(divisionId,viewer.employee.id);
 const permissions=Array.isArray(membership?.permissions)?membership.permissions:[];
 return {workspace,allowed:membership?.status==="activo"&&(permissions.includes(permission)||permissions.includes("*"))};
}

export const workspace=handler<{id:string}>(async(req,{id})=>{
 zUuid.parse(id);
 const viewer=await requireViewer(req);
 const {workspace,allowed}=await divisionAccess(viewer,id,"members.view");
 if(!allowed) throw badRequest("No tienes acceso a esta división.");
 const membership=viewer.employee?await Divisions.getDivisionMembership(id,viewer.employee.id):null;
 return {...workspace,access:{isAdmin:viewer.permissions.includes("configuracion.gestionar"),isLeader:workspace.division?.leader_employee_id===viewer.employee?.id,permissions:Array.isArray(membership?.permissions)?membership.permissions:[]}};
});

export const changeMember=handler<{id:string}>(async(req,{id})=>{
 zUuid.parse(id);
 const viewer=await requireViewer(req);
 const body=await parseJson(req,memberChangeSchema);
 const permission=body.rankId!==undefined?"ranks.manage":"members.manage";
 const {allowed}=await divisionAccess(viewer,id,permission);
 if(!allowed) throw badRequest("No tienes permisos para administrar integrantes.");
 const ok=await Divisions.updateDivisionMember(id,body.employeeId,{rankId:body.rankId,status:body.status});
 if(!ok) throw badRequest("No se pudo actualizar la membresía o el rango no pertenece a esta división.");
 await logAudit(viewer,{action:"division.member.update",entityType:"division_membership",entityId:body.employeeId,summary:"Actualizó una membresía de división",metadata:{divisionId:id,rankId:body.rankId,status:body.status}},req);
 return {ok:true};
});

export const updateRank=handler<{id:string}>(async(req,{id})=>{
 zUuid.parse(id);
 const viewer=await requireViewer(req);
 const body=await parseJson(req,rankPermissionSchema);
 const {allowed}=await divisionAccess(viewer,id,"ranks.manage");
 if(!allowed) throw badRequest("No tienes permisos para configurar rangos.");
 const ok=await Divisions.updateDivisionRankPermissions(id,body.rankId,body.permissions);
 if(!ok) throw badRequest("El rango no pertenece a esta división.");
 await logAudit(viewer,{action:"division.rank.permissions",entityType:"division_rank",entityId:body.rankId,summary:"Actualizó permisos de un rango de división",metadata:{divisionId:id,permissions:body.permissions}},req);
 return {ok:true};
});

export const createAnnouncement=handler<{id:string}>(async(req,{id})=>{
 zUuid.parse(id);
 const viewer=await requireViewer(req);
 const body=await parseJson(req,announcementSchema);
 const {allowed}=await divisionAccess(viewer,id,"announcements.manage");
 if(!allowed) throw badRequest("No tienes permisos para publicar anuncios.");
 const row=await Divisions.createDivisionAnnouncement({...body,divisionId:id,createdById:viewer.userId});
 await logAudit(viewer,{action:"division.announcement.create",entityType:"division_announcement",entityId:row.id,summary:"Publicó un anuncio de división",metadata:{divisionId:id}},req);
 return {id:row.id};
});

export const createRecord=handler<{id:string}>(async(req,{id})=>{
 zUuid.parse(id);
 const viewer=await requireViewer(req);
 const body=await parseJson(req,recordSchema);
 const {allowed}=await divisionAccess(viewer,id,"records.manage");
 if(!allowed) throw badRequest("No tienes permisos para crear registros en esta división.");
 const row=await Divisions.createDivisionRecord({...body,divisionId:id,createdById:viewer.userId});
 await logAudit(viewer,{action:"division.record.create",entityType:"division_record",entityId:row.id,summary:"Creó un registro en una división",metadata:{divisionId:id,type:body.recordType}},req);
 return {id:row.id};
});

export const uploadManual=handler<{id:string}>(async(req,{id})=>{
 zUuid.parse(id);
 const viewer=await requireViewer(req);
 const {allowed}=await divisionAccess(viewer,id,"manual.manage");
 if(!allowed) throw badRequest("No tienes permisos para actualizar el manual.");
 const form=await req.formData().catch(()=>null);
 if(!form) throw badRequest("Formulario inválido.");
 const title=String(form.get("title")??"Division Manual").trim().slice(0,120)||"Division Manual";
 const version=String(form.get("version")??"1.0").trim().slice(0,30)||"1.0";
 const files=form.getAll("file").filter((f):f is File=>f instanceof File);
 const checked=await checkAttachments(files);
 if(checked.length!==1) throw badRequest("Sube exactamente un archivo para el manual.");
 if(!["application/pdf","text/plain"].includes(checked[0].mimeType)) throw badRequest("El manual debe estar en PDF o TXT.");
 const stored=await storeFiles(checked,"adjunto",viewer.userId);
 await Divisions.setCurrentDivisionManual({divisionId:id,fileId:stored[0].id,title,version,uploadedById:viewer.userId});
 await logAudit(viewer,{action:"division.manual.upload",entityType:"division_manual",summary:"Actualizó el manual de una división",metadata:{divisionId:id,title,version}},req);
 return {ok:true};
});


export const setLeader=handler<{id:string}>(async(req,{id})=>{
 zUuid.parse(id);
 const viewer=await requireViewer(req);
 if(!viewer.permissions.includes("configuracion.gestionar")) throw badRequest("Solo la administración general puede asignar líderes de división.");
 const body=await parseJson(req,z.object({employeeId:zUuid.nullable()}));
 if(body.employeeId){
  const membership=await Divisions.getDivisionMembership(id,body.employeeId);
  if(!membership||membership.status!=="activo") throw badRequest("El líder debe ser un integrante activo de la división.");
 }
 const ok=await Divisions.setDivisionLeader(id,body.employeeId);
 if(!ok) throw badRequest("No se pudo actualizar el líder de la división.");
 await logAudit(viewer,{action:"division.leader.update",entityType:"division",entityId:id,summary:"Actualizó el liderazgo de una división",metadata:{employeeId:body.employeeId}},req);
 return {ok:true};
});
