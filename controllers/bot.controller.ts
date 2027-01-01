import "server-only";
import { z } from "zod";
import { badRequest, handler, parseJson, requirePermission } from "@/controllers/base/http";
import { botTokenConfigured, checkDiscordConnection, sendDiscordMessage } from "@/lib/services/discord";
import * as Bot from "@/models/bot.model";
import { logAudit } from "@/models/audit.model";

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

function publicView(s: Bot.BotSettings) {
  // Nunca se devuelve el token: solo si está configurado.
  return { ...s, tokenConfigured: botTokenConfigured() };
}

// GET /api/bot
export const show = handler(async (req) => {
  await requirePermission(req, "bot.gestionar");
  return { settings: publicView(await Bot.getBotSettings()) };
});

// PUT /api/bot
export const update = handler(async (req) => {
  const viewer = await requirePermission(req, "bot.gestionar");
  const body = await parseJson(req, schema);
  if (body.enabled && (!body.guildId || !body.channelId)) throw badRequest("Para activar la integración indica el servidor y el canal.");
  await Bot.updateBotSettings({ ...body, updatedById: viewer.userId, updatedAt: new Date() });
  await logAudit(viewer, { action: "bot.configurar", entityType: "bot", summary: `Actualizó la configuración de Fleeca Bot (${body.enabled ? "activada" : "desactivada"})`, metadata: { guildId: body.guildId, channelId: body.channelId } }, req);
  return { settings: publicView(await Bot.getBotSettings()) };
});

// POST /api/bot — comprobación real contra Discord y, opcionalmente, mensaje de prueba.
export const test = handler(async (req) => {
  const viewer = await requirePermission(req, "bot.gestionar");
  const { action } = await parseJson(req, z.object({ action: z.enum(["probar", "mensaje"]) }));
  const s = await Bot.getBotSettings();
  const result = await checkDiscordConnection(s.guildId, s.channelId);
  await Bot.recordBotCheck(result.ok, result.message);
  if (action === "mensaje" && result.ok) {
    if (!s.enabled) throw badRequest("Activa la integración para enviar mensajes.");
    await sendDiscordMessage("notices", "Mensaje de prueba", `Prueba de integración enviada por ${viewer.name} desde la plataforma.`);
  }
  await logAudit(viewer, { action: action === "mensaje" ? "bot.mensaje_prueba" : "bot.probar", entityType: "bot", summary: `${action === "mensaje" ? "Envió un mensaje de prueba" : "Comprobó la conexión"} de Fleeca Bot: ${result.message}` }, req);
  return { result, settings: publicView(await Bot.getBotSettings()) };
});
