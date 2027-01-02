import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/models/db";

export async function listCalendarEvents(includeManagement:boolean) {
 const r=await db.execute(sql`SELECT ev.*,u.name AS author_name FROM institutional_events ev LEFT JOIN "user" u ON u.id=ev.created_by_id
  WHERE ev.visibility='all' OR ${includeManagement} ORDER BY ev.starts_at LIMIT 300`);
 return r.rows;
}
export async function createCalendarEvent(v:{title:string;description:string;category:string;location:string|null;startsAt:string;endsAt:string|null;visibility:"all"|"management";createdById:string}) {
 const r=await db.execute(sql`INSERT INTO institutional_events(title,description,category,location,starts_at,ends_at,visibility,created_by_id)
  VALUES(${v.title},${v.description},${v.category},${v.location},${v.startsAt},${v.endsAt},${v.visibility},${v.createdById}) RETURNING id`);
 return r.rows[0] as {id:string};
}
