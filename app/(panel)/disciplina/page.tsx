import type { Metadata } from "next";
import { can, canActOnRank, requirePageViewer } from "@/controllers/base/session";
import { listRecordsWithRank } from "@/models/discipline.model";
import { listEmployeeOptions } from "@/models/employee.model";
import { NoAccess } from "@/views/components/fleeca/ui";
import { DisciplineClient } from "@/views/disciplina/discipline-client";

export const metadata: Metadata = { title: "Disciplina" };

export default async function DisciplinePage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "disciplina.ver")) return <NoAccess />;
  const [records, emps] = await Promise.all([listRecordsWithRank(), listEmployeeOptions()]);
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
      employees={emps
        .filter((e) => manage && canActOnRank(viewer, e.rankPosition) && e.id !== viewer.employee?.id)
        .map(({ id, fullName, rankName, rankPosition }) => ({ id, fullName, rankName, rankPosition }))}
    />
  );
}
