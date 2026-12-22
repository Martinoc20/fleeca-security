import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/models/db";
import { botSettings } from "@/models/schema";

export type BotSettings = typeof botSettings.$inferSelect;
export type BotSettingsUpdate = Partial<typeof botSettings.$inferInsert>;

/** Configuración de Fleeca Bot (fila única id = 1). El token nunca se guarda aquí. */
export async function getBotSettings(): Promise<BotSettings> {
  const [row] = await db.select().from(botSettings).where(eq(botSettings.id, 1)).limit(1);
  if (row) return row;
  const [created] = await db.insert(botSettings).values({ id: 1 }).onConflictDoNothing().returning();
  return created ?? (await db.select().from(botSettings).where(eq(botSettings.id, 1)).limit(1))[0];
}

export async function updateBotSettings(values: BotSettingsUpdate) {
  await getBotSettings();
  await db.update(botSettings).set(values).where(eq(botSettings.id, 1));
}

export async function recordBotCheck(ok: boolean, message: string) {
  await updateBotSettings({ lastCheckAt: new Date(), lastCheckOk: ok, lastCheckMessage: message });
}

export async function recordBotDelivery(ok: boolean, error?: string) {
  await updateBotSettings(ok ? { lastDeliveryAt: new Date(), lastDeliveryError: null } : { lastDeliveryError: error ?? "Error al enviar" });
}
