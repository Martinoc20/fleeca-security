import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/models/db";
import { notices } from "@/models/schema";

export type NoticeInsert = typeof notices.$inferInsert;
export type NoticeUpdate = Partial<NoticeInsert>;

/** Comunicados; con onlyPublished se omiten los borradores. Fijados primero. */
export async function listNotices(onlyPublished: boolean) {
  return db
    .select()
    .from(notices)
    .where(onlyPublished ? eq(notices.status, "publicado") : undefined)
    .orderBy(desc(notices.pinned), desc(notices.publishedAt), desc(notices.createdAt));
}

export async function listRecentPublished(limit: number) {
  return db.select().from(notices).where(eq(notices.status, "publicado")).orderBy(desc(notices.pinned), desc(notices.publishedAt)).limit(limit);
}

export async function getNotice(id: string) {
  const [row] = await db.select().from(notices).where(eq(notices.id, id)).limit(1);
  return row ?? null;
}

export async function createNotice(values: NoticeInsert) {
  const [row] = await db.insert(notices).values(values).returning({ id: notices.id });
  return row;
}

export async function updateNotice(id: string, values: NoticeUpdate) {
  await db.update(notices).set(values).where(eq(notices.id, id));
}

export async function deleteNotice(id: string) {
  await db.delete(notices).where(eq(notices.id, id));
}
