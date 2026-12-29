import type { Metadata } from "next";
import { requirePageViewer } from "@/controllers/base/session";
import { listEmployeeOptions } from "@/models/employee.model";
import { listAcademyData } from "@/models/academy.model";
import { AcademyClient } from "@/views/academy/academy-client";

export const metadata: Metadata = { title: "Fleeca Academy" };

export default async function AcademyPage() {
  const viewer = await requirePageViewer();
  const canManage = viewer.permissions.includes("academy.gestionar");
  const [data, employees] = await Promise.all([
    listAcademyData(canManage ? undefined : viewer.employee?.id),
    canManage ? listEmployeeOptions() : Promise.resolve([]),
  ]);
  return <AcademyClient canManage={canManage} data={data as never} employees={employees as never} />;
}
