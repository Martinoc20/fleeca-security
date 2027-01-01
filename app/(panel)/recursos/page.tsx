import type { Metadata } from "next";
import { can, canActOnRank, requirePageViewer } from "@/controllers/base/session";
import { listRequests, type RequestListItem } from "@/models/request.model";
import { ResourcesClient } from "@/views/recursos/resources-client";

export const metadata: Metadata = { title: "Recursos" };

export default async function ResourcesPage() {
  const viewer = await requirePageViewer();
  const reviewer = can(viewer, "solicitudes.revisar");
  const [mine, all] = await Promise.all([
    viewer.employee ? listRequests({ employeeId: viewer.employee.id }) : Promise.resolve([]),
    reviewer ? listRequests({ limit: 500 }) : Promise.resolve([]),
  ]);
  const ser = (r: RequestListItem) => ({
    id: r.id, type: r.type, reason: r.reason, startDate: r.startDate, endDate: r.endDate, status: r.status, createdAt: r.createdAt.toISOString(),
    employeeId: r.employeeId, employeeName: r.employeeName, rankName: r.rankName, files: r.files,
    reviewable: r.employeeId !== viewer.employee?.id && canActOnRank(viewer, r.rankPosition),
  });
  return <ResourcesClient hasEmployee={!!viewer.employee} isReviewer={reviewer} mine={mine.map(ser)} all={all.map(ser)} />;
}
