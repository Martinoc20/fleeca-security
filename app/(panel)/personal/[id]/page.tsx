import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { can, requirePageViewer } from "@/controllers/base/session";
import { getEmployeeProfileData } from "@/models/employee.model";
import { NoAccess } from "@/views/components/fleeca/ui";
import { ProfileView } from "@/views/personal/profile-view";

export const metadata: Metadata = { title: "Ficha de empleado" };

export default async function EmployeeProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const viewer = await requirePageViewer();
  const isSelf = viewer.employee?.id === id;
  if (!isSelf && !can(viewer, "personal.ver")) return <NoAccess />;

  const data = await getEmployeeProfileData(id, {
    isSelf,
    requests: isSelf || can(viewer, "solicitudes.revisar"),
    discipline: isSelf || can(viewer, "disciplina.ver"),
    operations: isSelf || can(viewer, "operaciones.ver"),
  });
  if (!data) notFound();
  return <ProfileView viewer={viewer} data={data} />;
}
