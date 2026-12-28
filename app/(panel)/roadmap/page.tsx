import type { Metadata } from "next";
import { can, requirePageViewer } from "@/controllers/base/session";
import { listProposals } from "@/models/proposal.model";
import { RoadmapClient } from "@/views/roadmap/roadmap-client";

export const metadata: Metadata = { title: "Roadmap" };

export default async function RoadmapPage() {
  const viewer = await requirePageViewer();
  const canManage = can(viewer, "roadmap.gestionar");
  const rows = canManage ? await listProposals() : viewer.employee ? await listProposals(viewer.employee.id) : [];
  return (
    <RoadmapClient
      canManage={canManage}
      canSubmit={!!viewer.employee}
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
