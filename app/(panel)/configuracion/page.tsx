import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { platformSettings, rankPermissions, ranks } from "@/lib/db/schema";
import { can, canActOnRank, requirePageViewer } from "@/lib/server/viewer";
import { NoAccess } from "@/components/fleeca/ui";
import { SettingsClient } from "./settings-client";

export const metadata: Metadata = { title: "Configuración" };

export default async function SettingsPage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "configuracion.gestionar")) return <NoAccess />;
  const [[settings], rankRows, perms] = await Promise.all([
    db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1),
    db.select().from(ranks).orderBy(asc(ranks.position)),
    db.select().from(rankPermissions),
  ]);
  return (
    <SettingsClient
      settings={{
        registrationOpen: settings?.registrationOpen ?? true,
        applicationsOpen: settings?.applicationsOpen ?? true,
        loginNotice: settings?.loginNotice ?? "",
        applicationIntro: settings?.applicationIntro ?? "",
      }}
      ranks={rankRows.map((r) => ({
        id: r.id,
        name: r.name,
        position: r.position,
        editable: canActOnRank(viewer, r.position),
        permissions: perms.filter((p) => p.rankId === r.id).map((p) => p.permission),
      }))}
    />
  );
}
