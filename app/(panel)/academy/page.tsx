import type { Metadata } from "next";
import { requirePageViewer } from "@/controllers/base/session";
import { AcademyClient } from "@/views/academy/academy-client";

export const metadata: Metadata = { title: "Fleeca Academy" };

export default async function AcademyPage() {
  const viewer = await requirePageViewer();
  return <AcademyClient canManage={viewer.permissions.includes("academy.gestionar")} />;
}
