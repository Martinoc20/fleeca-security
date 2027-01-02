import "server-only";
import { z } from "zod";
import { badRequest,handler,parseJson,requirePermission,requireViewer } from "@/controllers/base/http";
import { logAudit } from "@/models/audit.model";
import * as Calendar from "@/models/calendar.model";

const eventSchema=z.object({title:z.string().trim().min(3).max(120),description:z.string().trim().max(3000).default(""),category:z.string().trim().min(2).max(40).default("general"),location:z.string().trim().max(120).nullable().default(null),startsAt:z.string().datetime(),endsAt:z.string().datetime().nullable().default(null),visibility:z.enum(["all","management"]).default("all")});
export const list=handler(async req=>{
 const viewer=await requirePermission(req,"calendar.view");
 return {events:await Calendar.listCalendarEvents(viewer.permissions.includes("calendar.manage"))};
});
export const create=handler(async req=>{
 const viewer=await requirePermission(req,"calendar.manage");
 const body=await parseJson(req,eventSchema);
 if(body.endsAt&&new Date(body.endsAt)<=new Date(body.startsAt))throw badRequest("La fecha de finalización debe ser posterior al inicio.");
 const row=await Calendar.createCalendarEvent({...body,createdById:viewer.userId});
 await logAudit(viewer,{action:"calendar.event.create",entityType:"institutional_event",entityId:row.id,summary:`Programó el evento ${body.title}`},req);
 return {id:row.id};
});
