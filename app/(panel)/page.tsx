import { requirePageViewer } from "@/controllers/base/session";
import { getDashboardData } from "@/models/dashboard.model";
import { DashboardView } from "@/views/dashboard/dashboard-view";

export default async function DashboardPage() {
  const viewer = await requirePageViewer();
  return <DashboardView viewer={viewer} data={await getDashboardData(viewer)} />;
}
