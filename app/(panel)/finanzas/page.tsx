import type { Metadata } from "next";
import { can, requirePageViewer } from "@/controllers/base/session";
import { listTransactions } from "@/models/finance.model";
import { listEmployeeOptions } from "@/models/employee.model";
import { NoAccess } from "@/views/components/fleeca/ui";
import { FinanceClient } from "@/views/finanzas/finance-client";

export const metadata: Metadata = { title: "Finanzas" };

export default async function FinancePage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "finanzas.ver")) return <NoAccess message="La sección de Finanzas está restringida a los rangos autorizados." />;
  const [rows, emps] = await Promise.all([listTransactions(), listEmployeeOptions()]);
  return (
    <FinanceClient
      transactions={rows}
      employees={emps.map(({ id, fullName }) => ({ id, fullName })).sort((a, b) => a.fullName.localeCompare(b.fullName, "es"))}
      canManage={can(viewer, "finanzas.gestionar")}
    />
  );
}
