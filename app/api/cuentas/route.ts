import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { employees, ranks, user } from "@/lib/db/schema";
import { handler, requirePermission } from "@/lib/server/http";

export const GET = handler(async (req) => {
  await requirePermission(req, "cuentas.gestionar");
  const rows = await db
    .select({
      id: user.id,
      username: user.username,
      name: user.name,
      accountStatus: user.accountStatus,
      isSuperAdmin: user.isSuperAdmin,
      createdAt: user.createdAt,
      reviewedAt: user.reviewedAt,
      reviewNote: user.reviewNote,
      employeeId: employees.id,
      employeeName: employees.fullName,
      rankName: ranks.name,
    })
    .from(user)
    .leftJoin(employees, eq(employees.userId, user.id))
    .leftJoin(ranks, eq(ranks.id, employees.rankId))
    .orderBy(desc(user.createdAt));
  return { accounts: rows };
});
