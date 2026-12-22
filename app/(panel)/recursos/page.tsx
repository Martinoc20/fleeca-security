import type { Metadata } from "next";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { employeeRequestFiles, employeeRequests, employees, ranks } from "@/lib/db/schema";
import { can, canActOnRank, requirePageViewer } from "@/lib/server/viewer";
import { ResourcesClient } from "./resources-client";

export const metadata: Metadata = { title: "Recursos" };

function baseQuery() {
  return db
    .select({
      id: employeeRequests.id,
      type: employeeRequests.type,
      reason: employeeRequests.reason,
      startDate: employeeRequests.startDate,
      endDate: employeeRequests.endDate,
      status: employeeRequests.status,
      createdAt: employeeRequests.createdAt,
      employeeId: employees.id,
      employeeName: employees.fullName,
      rankName: ranks.name,
      rankPosition: ranks.position,
      files: sql<number>`(select count(*)::int from ${employeeRequestFiles} where ${employeeRequestFiles.requestId} = ${employeeRequests.id})`,
    })
    .from(employeeRequests)
    .innerJoin(employees, eq(employees.id, employeeRequests.employeeId))
    .innerJoin(ranks, eq(ranks.id, employees.rankId));
}

export default async function ResourcesPage() {
  const viewer = await requirePageViewer();
  const reviewer = can(viewer, "solicitudes.revisar");
  const [mine, all] = await Promise.all([
    viewer.employee ? baseQuery().where(eq(employeeRequests.employeeId, viewer.employee.id)).orderBy(desc(employeeRequests.createdAt)) : Promise.resolve([]),
    reviewer ? baseQuery().orderBy(desc(employeeRequests.createdAt)).limit(500) : Promise.resolve([]),
  ]);
  const ser = (r: Awaited<ReturnType<typeof baseQuery>>[number]) => ({
    id: r.id, type: r.type, reason: r.reason, startDate: r.startDate, endDate: r.endDate, status: r.status, createdAt: r.createdAt.toISOString(),
    employeeId: r.employeeId, employeeName: r.employeeName, rankName: r.rankName, files: r.files,
    reviewable: r.employeeId !== viewer.employee?.id && canActOnRank(viewer, r.rankPosition),
  });
  return <ResourcesClient hasEmployee={!!viewer.employee} isReviewer={reviewer} mine={mine.map(ser)} all={all.map(ser)} />;
}
