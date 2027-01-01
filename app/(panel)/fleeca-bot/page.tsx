import type { Metadata } from "next";
import { can, requirePageViewer } from "@/controllers/base/session";
import { botTokenConfigured, getBotSettings } from "@/lib/services/discord";
import { NoAccess } from "@/views/components/fleeca/ui";
import { BotClient } from "@/views/fleeca-bot/bot-client";

export const metadata: Metadata = { title: "Fleeca Bot" };

export default async function BotPage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "bot.gestionar")) return <NoAccess />;
  const s = await getBotSettings();
  return (
    <BotClient
      tokenConfigured={botTokenConfigured()}
      initial={{
        enabled: s.enabled,
        guildId: s.guildId ?? "",
        channelId: s.channelId ?? "",
        notifyNotices: s.notifyNotices,
        notifyRequests: s.notifyRequests,
        notifyAccounts: s.notifyAccounts,
        notifyPersonnel: s.notifyPersonnel,
        notifyOperations: s.notifyOperations,
      }}
      status={{
        lastCheckAt: s.lastCheckAt?.toISOString() ?? null,
        lastCheckOk: s.lastCheckOk,
        lastCheckMessage: s.lastCheckMessage,
        lastDeliveryAt: s.lastDeliveryAt?.toISOString() ?? null,
        lastDeliveryError: s.lastDeliveryError,
      }}
    />
  );
}
