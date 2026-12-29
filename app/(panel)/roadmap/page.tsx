import type { Metadata } from "next";
import { can, requirePageViewer } from "@/controllers/base/session";
import { listProposals } from "@/models/proposal.model";
import { listRoadmapVersions } from "@/models/roadmap-version.model";
import { RoadmapClient } from "@/views/roadmap/roadmap-client";

export const metadata: Metadata = { title: "Roadmap" };

export default async function RoadmapPage() {
  const viewer = await requirePageViewer();
  const canManage = can(viewer, "roadmap.gestionar");
  const rows = canManage ? await listProposals() : viewer.employee ? await listProposals(viewer.employee.id) : [];
  const roadmapVersions = await listRoadmapVersions();
  return (
    <RoadmapClient
      canManage={canManage}
      initialVersions={roadmapVersions.map((v) => ({ version: v.version, title: v.title, description: v.description, status: v.status, current: v.current, featured: v.featured, icon: v.icon, items: v.items }))}\n      canSubmit={!!viewer.employee}
      proposals={rows.map((p) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        description: p.description,
        status: p.status,
        reviewNote: p.reviewNote,
        createdAt: p.createdAt.toISOString(),
        reviewedAt: p.reviewedAt?.toISOString() ?? null,
        employeeName: p.employeeName,
        rankName: p.rankName,
        reviewerName: p.reviewerName,
      }))}
    />
  );
}
