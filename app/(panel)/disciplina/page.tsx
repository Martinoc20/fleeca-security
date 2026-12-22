import type { Metadata } from "next";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { disciplineRecords, employees, ranks } from "@/lib/db/schema";
import { can, canActOnRank, requirePageViewer } from "@/lib/server/viewer";
import { NoAccess } from "@/components/fleeca/ui";
import { DisciplineClient } from "./discipline-client";

export const metadata: Metadata = { title: "Disciplina" };

export default async function DisciplinePage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "disciplina.ver")) return <NoAccess />;
  const [records, emps] = await Promise.all([
    db
      .select({ r: disciplineRecords, rankPosition: ranks.position })
      .from(disciplineRecords)
      .leftJoin(employees, eq(employees.id, disciplineRecords.employeeId))
      .leftJoin(ranks, eq(ranks.id, employees.rankId))
      .orderBy(desc(disciplineRecords.incidentDate), desc(disciplineRecords.createdAt)),
    db.select({ id: employees.id, fullName: employees.fullName, rankName: ranks.name, rankPosition: ranks.position }).from(employees).innerJoin(ranks, eq(ranks.id, employees.rankId)).orderBy(asc(ranks.position), asc(employees.fullName)),
  ]);
  const manage = can(viewer, "disciplina.gestionar");
  const isTop = viewer.isSuperAdmin || viewer.employee?.rankPosition === 1;
  return (
    <DisciplineClient
      canManage={manage}
      records={records.map(({ r, rankPosition }) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
        editable: manage && (r.employeeId ? rankPosition != null && canActOnRank(viewer, rankPosition) && r.employeeId !== viewer.employee?.id : isTop),
      }))}
      employees={emps.filter((e) => manage && canActOnRank(viewer, e.rankPosition) && e.id !== viewer.employee?.id)}
    />
  );
}
