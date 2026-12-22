import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { requirePageViewer } from "@/lib/server/viewer";
import { NotificationsClient } from "./notifications-client";

export const metadata: Metadata = { title: "Notificaciones" };

export default async function NotificationsPage() {
  const viewer = await requirePageViewer();
  const rows = await db.select().from(notifications).where(eq(notifications.userId, viewer.userId)).orderBy(desc(notifications.createdAt)).limit(200);
  return (
    <NotificationsClient
      items={rows.map((n) => ({ id: n.id, title: n.title, body: n.body, link: n.link, category: n.category, read: !!n.readAt, createdAt: n.createdAt.toISOString() }))}
    />
  );
}
