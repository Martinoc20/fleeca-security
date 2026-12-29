import "server-only";
import { z } from "zod";
import { badRequest, handler, requirePermission, zUuid } from "@/controllers/base/http";
import { checkPhoto } from "@/controllers/validators/files";
import { storeFiles } from "@/models/file.model";
import * as Work from "@/models/work.model";
import { logAudit } from "@/models/audit.model";

type Params = { id: string };
const TYPES = ["Instalación de alarmas", "Reparación de cámaras", "Reabastecimiento de ATM", "Servicio de escolta"] as const;
const parseParticipants = (v: FormDataEntryValue | null) => {
  try { const x = JSON.parse(String(v ?? "[]")); return z.array(z.string().uuid()).max(50).parse(x); }
  catch { throw badRequest("La lista de participantes no es válida."); }
};
async function readForm(req: Request, kind: "activity" | "job") {
  const form = await req.formData();
  const participants = parseParticipants(form.get("participants"));
  const vehicle = String(form.get("vehicleId") ?? "") || null;
  if (vehicle) z.string().uuid().parse(vehicle);
  const description = String(form.get("description") ?? "").trim() || null;
  const title = String(form.get("title") ?? "").trim();
  const type = String(form.get("type") ?? "");
  const status = String(form.get("status") ?? "pendiente");
  if (kind === "activity" && !TYPES.includes(type as typeof TYPES[number])) throw badRequest("Selecciona un tipo de actividad válido.");
  if (kind === "job" && (title.length < 2 || title.length > 120)) throw badRequest("El título debe tener entre 2 y 120 caracteres.");
  if (description && description.length > 2000) throw badRequest("La descripción supera 2000 caracteres.");
  if (kind === "job" && !["pendiente","en_progreso","completado","cancelado"].includes(status)) throw badRequest("Estado de encargo inválido.");
  const file = form.get("image");
  return { participants, vehicleId: vehicle, description, title, type, status, file: file instanceof File && file.size ? file : null };
}
async function saveImage(file: File | null, userId: string) {
  if (!file) return null;
  const checked = await checkPhoto(file);
  const [saved] = await storeFiles([checked], "foto", userId);
  return saved.id;
}
export const list = handler(async req => {
  await requirePermission(req, "actividades.ver");
  return { activities: await Work.listActivities() };
});
export const create = handler(async req => {
  const viewer = await requirePermission(req, "actividades.gestionar");
  const f = await readForm(req,"activity");
  const imageFileId = await saveImage(f.file,viewer.userId);
  const row = await Work.createActivity({ type:f.type, description:f.description, vehicleId:f.vehicleId, imageFileId, createdById:viewer.userId },f.participants);
  await logAudit(viewer,{action:"actividad.crear",entityType:"actividad",entityId:row.id,summary:`Registró la actividad «${f.type}»`},req);
  return {id:row.id};
});
export const update = handler<Params>(async(req,{id})=>{
  zUuid.parse(id); const viewer=await requirePermission(req,"actividades.gestionar"); const f=await readForm(req,"activity");
  const imageFileId=await saveImage(f.file,viewer.userId);
  await Work.updateActivity(id,{type:f.type,description:f.description,vehicleId:f.vehicleId,...(imageFileId?{imageFileId}:{})},f.participants);
  await logAudit(viewer,{action:"actividad.editar",entityType:"actividad",entityId:id,summary:`Actualizó la actividad «${f.type}»`},req);
  return {ok:true};
});
export const remove = handler<Params>(async(req,{id})=>{
  zUuid.parse(id);const viewer=await requirePermission(req,"actividades.gestionar");
  await Work.deleteActivity(id);await logAudit(viewer,{action:"actividad.eliminar",entityType:"actividad",entityId:id,summary:"Eliminó una actividad"},req);return {ok:true};
});
export const listJobs = handler(async req=>{
  await requirePermission(req,"encargos.ver"); return {jobOrders:await Work.listJobOrders()};
});
export const createJob = handler(async req=>{
  const viewer=await requirePermission(req,"encargos.gestionar");const f=await readForm(req,"job");
  const imageFileId=await saveImage(f.file,viewer.userId);
  const row=await Work.createJobOrder({title:f.title,description:f.description,vehicleId:f.vehicleId,imageFileId,status:f.status,createdById:viewer.userId},f.participants);
  await logAudit(viewer,{action:"encargo.crear",entityType:"encargo",entityId:row.id,summary:`Registró el encargo «${f.title}»`},req);return {id:row.id};
});
export const updateJob = handler<Params>(async(req,{id})=>{
  zUuid.parse(id);const viewer=await requirePermission(req,"encargos.gestionar");const f=await readForm(req,"job");
  const imageFileId=await saveImage(f.file,viewer.userId);
  await Work.updateJobOrder(id,{title:f.title,description:f.description,vehicleId:f.vehicleId,status:f.status,...(imageFileId?{imageFileId}:{})},f.participants);
  await logAudit(viewer,{action:"encargo.editar",entityType:"encargo",entityId:id,summary:`Actualizó el encargo «${f.title}»`},req);return {ok:true};
});
export const removeJob = handler<Params>(async(req,{id})=>{
  zUuid.parse(id);const viewer=await requirePermission(req,"encargos.gestionar");
  await Work.deleteJobOrder(id);await logAudit(viewer,{action:"encargo.eliminar",entityType:"encargo",entityId:id,summary:"Eliminó un encargo"},req);return {ok:true};
});
