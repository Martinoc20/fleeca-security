import type { Metadata } from "next";
import { asc, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { employees, ranks, user } from "@/lib/db/schema";
import { can, canActOnRank, requirePageViewer } from "@/lib/server/viewer";
import { listRanks } from "@/lib/server/employees";
import { NoAccess } from "@/components/fleeca/ui";
import { PersonalClient } from "./personal-client";

export const metadata: Metadata = { title: "Personal" };

export default async function PersonalPage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "personal.ver")) return <NoAccess />;

  const [rankList, list] = await Promise.all([
    listRanks(),
    db
      .select({
        id: employees.id,
        fullName: employees.fullName,
        discordUsername: employees.discordUsername,
        badgeNumber: employees.badgeNumber,
        status: employees.status,
        joinedAt: employees.joinedAt,
        rankId: employees.rankId,
        rankName: ranks.name,
        rankPosition: ranks.position,
        photoFileId: employees.photoFileId,
        accountUsername: user.username,
      })
      .from(employees)
      .innerJoin(ranks, eq(ranks.id, employees.rankId))
      .leftJoin(user, eq(user.id, employees.userId))
      .orderBy(asc(ranks.position), asc(employees.fullName)),
  ]);

  const manageAccounts = can(viewer, "cuentas.gestionar");
  const accounts = manageAccounts
    ? await db
        .select({
          id: user.id,
          username: user.username,
          name: user.name,
          accountStatus: user.accountStatus,
          isSuperAdmin: user.isSuperAdmin,
          createdAt: user.createdAt,
          reviewNote: user.reviewNote,
          employeeId: employees.id,
          employeeName: employees.fullName,
          rankName: ranks.name,
        })
        .from(user)
        .leftJoin(employees, eq(employees.userId, user.id))
        .leftJoin(ranks, eq(ranks.id, employees.rankId))
        .orderBy(desc(user.createdAt))
    : [];
  const unlinkedEmployees = manageAccounts
    ? await db
        .select({ id: employees.id, fullName: employees.fullName, discordUsername: employees.discordUsername, rankName: ranks.name })
        .from(employees)
        .innerJoin(ranks, eq(ranks.id, employees.rankId))
        .where(isNull(employees.userId))
        .orderBy(asc(ranks.position))
    : [];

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
