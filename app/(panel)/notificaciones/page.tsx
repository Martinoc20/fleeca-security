import type { Metadata } from "next";
import { requirePageViewer } from "@/controllers/base/session";
import { listUserNotifications } from "@/models/notification.model";
import { NotificationsClient } from "@/views/notificaciones/notifications-client";

export const metadata: Metadata = { title: "Notificaciones" };

export default async function NotificationsPage() {
  const viewer = await requirePageViewer();
  const rows = await listUserNotifications(viewer.userId, 200);
  return (
    <NotificationsClient
      items={rows.map((n) => ({ id: n.id, title: n.title, body: n.body, link: n.link, category: n.category, read: !!n.readAt, createdAt: n.createdAt.toISOString() }))}
    />
  );
}
