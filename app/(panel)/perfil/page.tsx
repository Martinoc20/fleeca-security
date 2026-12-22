import type { Metadata } from "next";
import { requirePageViewer } from "@/controllers/base/session";
import { ProfileClient } from "@/views/perfil/profile-client";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function ProfilePage() {
  const viewer = await requirePageViewer();
  return (
    <ProfileClient
      username={viewer.username}
      name={viewer.name}
      isSuperAdmin={viewer.isSuperAdmin}
      employee={viewer.employee ? { id: viewer.employee.id, fullName: viewer.employee.fullName, rankName: viewer.employee.rankName, status: viewer.employee.status, photoFileId: viewer.employee.photoFileId } : null}
      permissionCount={viewer.permissions.length}
    />
  );
}
