import type { Metadata } from "next";
import { can, requirePageViewer } from "@/lib/server/viewer";
import { NoAccess } from "@/components/fleeca/ui";
import { AuditClient } from "./audit-client";

export const metadata: Metadata = { title: "Auditoría" };

export default async function AuditPage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "auditoria.ver")) return <NoAccess />;
  return <AuditClient />;
}
