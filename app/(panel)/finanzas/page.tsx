import type { Metadata } from "next";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { employees, financeTransactions } from "@/lib/db/schema";
import { can, requirePageViewer } from "@/lib/server/viewer";
import { NoAccess } from "@/components/fleeca/ui";
import { FinanceClient } from "./finance-client";

export const metadata: Metadata = { title: "Finanzas" };

export default async function FinancePage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "finanzas.ver")) return <NoAccess message="La sección de Finanzas está restringida a los rangos autorizados." />;
  const [rows, emps] = await Promise.all([
    db
      .select({
        id: financeTransactions.id,
        type: financeTransactions.type,
        concept: financeTransactions.concept,
        category: financeTransactions.category,
        amount: financeTransactions.amount,
        date: financeTransactions.date,
        notes: financeTransactions.notes,
        employeeId: financeTransactions.employeeId,
        employeeName: employees.fullName,
      })
      .from(financeTransactions)
      .leftJoin(employees, eq(employees.id, financeTransactions.employeeId))
      .orderBy(desc(financeTransactions.date), desc(financeTransactions.createdAt)),
    db.select({ id: employees.id, fullName: employees.fullName }).from(employees).orderBy(asc(employees.fullName)),
  ]);
  return <FinanceClient transactions={rows} employees={emps} canManage={can(viewer, "finanzas.gestionar")} />;
}
