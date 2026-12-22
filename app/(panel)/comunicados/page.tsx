import type { Metadata } from "next";
import { can, requirePageViewer } from "@/controllers/base/session";
import { listNotices } from "@/models/notice.model";
import { NoticesClient } from "@/views/comunicados/notices-client";

export const metadata: Metadata = { title: "Comunicados" };

export default async function NoticesPage() {
  const viewer = await requirePageViewer();
  const manage = can(viewer, "comunicados.gestionar");
  const rows = await listNotices(!manage);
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
