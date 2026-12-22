import "server-only";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, type Tx } from "@/models/db";
import { employees, ranks, session, user } from "@/models/schema";
import type { AccountStatus } from "@/lib/constants";

/** Cuentas de acceso con su ficha vinculada (si la tienen). */
export async function listAccounts() {
  return db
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
}

export async function getAccount(id: string) {
  const [row] = await db
    .select({ id: user.id, username: user.username, name: user.name, accountStatus: user.accountStatus, isSuperAdmin: user.isSuperAdmin, createdAt: user.createdAt, reviewNote: user.reviewNote })
    .from(user)
    .where(eq(user.id, id))
    .limit(1);
  return row ?? null;
}

export async function findAccountByUsername(username: string) {
  const [row] = await db.select({ id: user.id, accountStatus: user.accountStatus }).from(user).where(eq(user.username, username)).limit(1);
  return row ?? null;
}

/** Cuenta todavía sin ficha: por id o, si no se indica, por usuario exacto. */
export async function findUnlinkedAccount(by: { id?: string | null; username: string }) {
  const [row] = await db
    .select({ id: user.id, username: user.username, status: user.accountStatus })
    .from(user)
    .leftJoin(employees, eq(employees.userId, user.id))
    .where(and(by.id ? eq(user.id, by.id) : eq(user.username, by.username), isNull(employees.id)))
    .limit(1);
  return row ?? null;
}

/** Cambia el estado de la cuenta dejando constancia de quién la revisó. */
export async function setAccountStatus(id: string, status: AccountStatus, reviewerId: string, note: string | null, tx?: Tx) {
  await (tx ?? db).update(user).set({ accountStatus: status, reviewedById: reviewerId, reviewedAt: new Date(), reviewNote: note }).where(eq(user.id, id));
}

/** Cierra todas las sesiones activas de una cuenta. */
export async function revokeSessions(userId: string, tx?: Tx) {
  await (tx ?? db).delete(session).where(eq(session.userId, userId));
}
