import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { botSettings } from "@/lib/db/schema";

export type DiscordCategory = "notices" | "requests" | "accounts" | "personnel" | "operations";

const API = "https://discord.com/api/v10";

/** El token solo existe en el servidor (variable de entorno). Nunca se envía al navegador ni se guarda en BD. */
export function botTokenConfigured() {
  return Boolean(process.env.DISCORD_BOT_TOKEN?.trim());
}

function authHeaders() {
  return {
    Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN!.trim()}`,
    "Content-Type": "application/json",
    "User-Agent": "FleecaSecurityPanel (internal, 1.0)",
  };
}

export async function getBotSettings() {
  const [row] = await db.select().from(botSettings).where(eq(botSettings.id, 1)).limit(1);
  if (row) return row;
  const [created] = await db.insert(botSettings).values({ id: 1 }).onConflictDoNothing().returning();
  return created ?? (await db.select().from(botSettings).where(eq(botSettings.id, 1)).limit(1))[0];
}

const categoryFlag: Record<DiscordCategory, keyof Awaited<ReturnType<typeof getBotSettings>>> = {
  notices: "notifyNotices",
  requests: "notifyRequests",
  accounts: "notifyAccounts",
  personnel: "notifyPersonnel",
  operations: "notifyOperations",
};

/** Comprueba el token y el canal contra la API real de Discord. */
export async function checkDiscordConnection(guildId: string | null, channelId: string | null) {
  if (!botTokenConfigured()) return { ok: false, message: "Falta la variable de entorno DISCORD_BOT_TOKEN en el servidor." };
  if (!guildId || !channelId) return { ok: false, message: "Configura el ID del servidor y del canal." };
  try {
    const me = await fetch(`${API}/users/@me`, { headers: authHeaders(), cache: "no-store" });
    if (!me.ok) return { ok: false, message: `Token rechazado por Discord (HTTP ${me.status}).` };
    const bot = (await me.json()) as { username?: string };
    const ch = await fetch(`${API}/channels/${channelId}`, { headers: authHeaders(), cache: "no-store" });
    if (ch.status === 404) return { ok: false, message: "El canal no existe o el bot no puede verlo." };
    if (ch.status === 403) return { ok: false, message: "El bot no tiene acceso a ese canal." };
    if (!ch.ok) return { ok: false, message: `Discord respondió HTTP ${ch.status} al consultar el canal.` };
    const channel = (await ch.json()) as { guild_id?: string; name?: string };
    if (channel.guild_id !== guildId) return { ok: false, message: "El canal no pertenece al servidor indicado." };
    return { ok: true, message: `Conectado como ${bot.username ?? "bot"} · canal #${channel.name ?? channelId}` };
  } catch (e) {
    return { ok: false, message: `No se pudo contactar con Discord: ${(e as Error).message}` };
  }
}

/** Envía un mensaje al canal configurado si la integración y la categoría están activas. No lanza errores. */
export async function sendDiscordMessage(category: DiscordCategory, title: string, description: string, url?: string) {
  try {
    if (!botTokenConfigured()) return;
    const settings = await getBotSettings();
    if (!settings?.enabled || !settings.channelId || !settings[categoryFlag[category]]) return;
    const base = process.env.BETTER_AUTH_URL?.replace(/\/$/, "");
    const res = await fetch(`${API}/channels/${settings.channelId}/messages`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        allowed_mentions: { parse: [] },
        embeds: [
          {
            title: title.slice(0, 250),
            description: description.slice(0, 3900),
            color: 0x087c45,
            url: base && url ? `${base}${url}` : undefined,
            footer: { text: "Fleeca Security · Plataforma institucional" },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
    await db
      .update(botSettings)
      .set(
        res.ok
          ? { lastDeliveryAt: new Date(), lastDeliveryError: null }
          : { lastDeliveryError: `HTTP ${res.status} al enviar (${new Date().toISOString()})` },
      )
      .where(eq(botSettings.id, 1));
  } catch (e) {
    console.error("[discord]", e);
  }
}
