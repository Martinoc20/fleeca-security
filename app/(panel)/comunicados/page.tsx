import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { notices } from "@/lib/db/schema";
import { can, requirePageViewer } from "@/lib/server/viewer";
import { NoticesClient } from "./notices-client";

export const metadata: Metadata = { title: "Comunicados" };

export default async function NoticesPage() {
  const viewer = await requirePageViewer();
  const manage = can(viewer, "comunicados.gestionar");
  const rows = await db
    .select()
    .from(notices)
    .where(manage ? undefined : eq(notices.status, "publicado"))
    .orderBy(desc(notices.pinned), desc(notices.publishedAt), desc(notices.createdAt));
  return (
    <NoticesClient
      canManage={manage}
      notices={rows.map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        status: n.status,
        pinned: n.pinned,
        authorName: n.authorName,
        publishedAt: n.publishedAt?.toISOString() ?? null,
        createdAt: n.createdAt.toISOString(),
        updatedAt: n.updatedAt.toISOString(),
      }))}
    />
  );
}
