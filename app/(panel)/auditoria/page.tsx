import type { Metadata } from "next";
import { can, requirePageViewer } from "@/controllers/base/session";
import { NoAccess } from "@/views/components/fleeca/ui";
import { AuditClient } from "@/views/auditoria/audit-client";

export const metadata: Metadata = { title: "Auditoría" };

export default async function AuditPage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "auditoria.ver")) return <NoAccess />;
  return <AuditClient />;
}
