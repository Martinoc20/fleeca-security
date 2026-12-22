import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { botSettings } from "@/lib/db/schema";
import { badRequest, handler, parseJson, requirePermission } from "@/lib/server/http";
import { botTokenConfigured, checkDiscordConnection, getBotSettings, sendDiscordMessage } from "@/lib/server/discord";
import { logAudit } from "@/lib/server/audit";

const snowflake = z
  .string()
  .trim()
  .regex(/^\d{17,20}$/, "Debe ser un ID numérico de Discord (17-20 dígitos).")
  .optional()
  .nullable()
  .or(z.literal("").transform(() => null))
  .transform((v) => (v ? v : null));

const schema = z.object({
  enabled: z.boolean(),
  guildId: snowflake,
  channelId: snowflake,
  notifyNotices: z.boolean(),
  notifyRequests: z.boolean(),
  notifyAccounts: z.boolean(),
  notifyPersonnel: z.boolean(),
  notifyOperations: z.boolean(),
});

function publicView(s: Awaited<ReturnType<typeof getBotSettings>>) {
  // Nunca se devuelve el token: solo si está configurado.
  return { ...s, tokenConfigured: botTokenConfigured() };
}

export const GET = handler(async (req) => {
  await requirePermission(req, "bot.gestionar");
  return { settings: publicView(await getBotSettings()) };
});

export const PUT = handler(async (req) => {
  const viewer = await requirePermission(req, "bot.gestionar");
  const body = await parseJson(req, schema);
  if (body.enabled && (!body.guildId || !body.channelId)) throw badRequest("Para activar la integración indica el servidor y el canal.");
  await getBotSettings();
  await db.update(botSettings).set({ ...body, updatedById: viewer.userId, updatedAt: new Date() }).where(eq(botSettings.id, 1));
  await logAudit(viewer, { action: "bot.configurar", entityType: "bot", summary: `Actualizó la configuración de Fleeca Bot (${body.enabled ? "activada" : "desactivada"})`, metadata: { guildId: body.guildId, channelId: body.channelId } }, req);
  return { settings: publicView(await getBotSettings()) };
});

/** Comprobación real contra Discord y, opcionalmente, mensaje de prueba. */
export const POST = handler(async (req) => {
  const viewer = await requirePermission(req, "bot.gestionar");
  const { action } = await parseJson(req, z.object({ action: z.enum(["probar", "mensaje"]) }));
  const s = await getBotSettings();
  const result = await checkDiscordConnection(s.guildId, s.channelId);
  await db
    .update(botSettings)
    .set({ lastCheckAt: new Date(), lastCheckOk: result.ok, lastCheckMessage: result.message })
    .where(eq(botSettings.id, 1));
  if (action === "mensaje" && result.ok) {
    if (!s.enabled) throw badRequest("Activa la integración para enviar mensajes.");
    await sendDiscordMessage("notices", "Mensaje de prueba", `Prueba de integración enviada por ${viewer.name} desde la plataforma.`);
  }
  await logAudit(viewer, { action: action === "mensaje" ? "bot.mensaje_prueba" : "bot.probar", entityType: "bot", summary: `${action === "mensaje" ? "Envió un mensaje de prueba" : "Comprobó la conexión"} de Fleeca Bot: ${result.message}` }, req);
  return { result, settings: publicView(await getBotSettings()) };
});
