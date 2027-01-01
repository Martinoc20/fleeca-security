import type { Metadata } from "next";
import { can, canActOnRank, requirePageViewer } from "@/controllers/base/session";
import { findPlatformSettings, listRanksWithPermissions } from "@/models/settings.model";
import { NoAccess } from "@/views/components/fleeca/ui";
import { SettingsClient } from "@/views/configuracion/settings-client";

export const metadata: Metadata = { title: "Configuración" };

export default async function SettingsPage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "configuracion.gestionar")) return <NoAccess />;
  const [settings, rankRows] = await Promise.all([findPlatformSettings(), listRanksWithPermissions()]);
  return (
    <SettingsClient
      settings={{
        registrationOpen: settings?.registrationOpen ?? true,
        applicationsOpen: settings?.applicationsOpen ?? true,
        loginNotice: settings?.loginNotice ?? "",
        applicationIntro: settings?.applicationIntro ?? "",
      }}
      ranks={rankRows.map((r) => ({ id: r.id, name: r.name, position: r.position, editable: canActOnRank(viewer, r.position), permissions: r.permissions }))}
    />
  );
}
