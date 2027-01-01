import type { Metadata } from "next";
import { can, canActOnRank, requirePageViewer } from "@/controllers/base/session";
import { listEmployees, listRanks, listUnlinkedEmployees } from "@/models/employee.model";
import { listAccounts } from "@/models/account.model";
import { NoAccess } from "@/views/components/fleeca/ui";
import { PersonalClient } from "@/views/personal/personal-client";

export const metadata: Metadata = { title: "Personal" };

export default async function PersonalPage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "personal.ver")) return <NoAccess />;

  const manageAccounts = can(viewer, "cuentas.gestionar");
  const [rankList, list, accounts, unlinkedEmployees] = await Promise.all([
    listRanks(),
    listEmployees(),
    manageAccounts ? listAccounts() : Promise.resolve([]),
    manageAccounts ? listUnlinkedEmployees() : Promise.resolve([]),
  ]);

  return (
    <PersonalClient
      employees={list.map((e) => ({ ...e, manageable: canActOnRank(viewer, e.rankPosition) && e.id !== viewer.employee?.id }))}
      ranks={rankList}
      assignableRankIds={rankList.filter((r) => canActOnRank(viewer, r.position)).map((r) => r.id)}
      accounts={accounts.map((a) => ({ ...a, createdAt: a.createdAt.toISOString(), isSelf: a.id === viewer.userId }))}
      unlinkedEmployees={unlinkedEmployees}
      perms={{
        create: can(viewer, "personal.crear"),
        edit: can(viewer, "personal.editar"),
        remove: can(viewer, "personal.eliminar"),
        rank: can(viewer, "personal.rangos"),
        status: can(viewer, "personal.estados"),
        accounts: manageAccounts,
      }}
    />
  );
}
