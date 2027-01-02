import type { Metadata } from "next";
import { requirePageViewer } from "@/controllers/base/session";
import { listEmployeeOptions } from "@/models/employee.model";
import { listAcademyData } from "@/models/academy.model";
import { getEmployeeDivisionMembershipByCode, listDivisionInstructorOptions } from "@/models/divisions.model";
import { AcademyClient } from "@/views/academy/academy-client";

export const metadata: Metadata = { title: "Fleeca Academy" };

export default async function AcademyPage() {
  const viewer = await requirePageViewer();
  const ifaMembership = viewer.employee ? await getEmployeeDivisionMembershipByCode("IFA", viewer.employee.id) : null;
  const canManage = viewer.permissions.includes("academy.gestionar") || (ifaMembership?.status === "activo" && Array.isArray(ifaMembership.permissions) && ifaMembership.permissions.includes("academy.manage"));
  const [data, employees] = await Promise.all([
    listAcademyData(canManage ? undefined : viewer.employee?.id),
    canManage ? listDivisionInstructorOptions("IFA") : Promise.resolve([]),
  ]);
  return <AcademyClient canManage={canManage} data={data as never} employees={employees.map((e:any)=>({id:e.id,fullName:e.full_name,instructorTypes:["ifa"]})) as never} />;
}
