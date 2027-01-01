import "server-only";
import { z } from "zod";
import { handler, parseJson, requireViewer } from "@/controllers/base/http";
import { clearRead, countUnread, listUserNotifications, markRead } from "@/models/notification.model";

// GET /api/notificaciones?limite=N
export const list = handler(async (req) => {
  const viewer = await requireViewer(req);
  const limit = Math.min(100, Math.max(1, Number(new URL(req.url).searchParams.get("limite") ?? 15) || 15));
  const [items, unread] = await Promise.all([listUserNotifications(viewer.userId, limit), countUnread(viewer.userId)]);
  return { notifications: items, unread };
});

const readSchema = z.union([z.object({ all: z.literal(true) }), z.object({ ids: z.array(z.string().uuid()).min(1).max(100) })]);

// PATCH /api/notificaciones — marcar como leídas.
export const read = handler(async (req) => {
  const viewer = await requireViewer(req);
  const body = await parseJson(req, readSchema);
  await markRead(viewer.userId, "all" in body ? null : body.ids);
  return { ok: true };
});

// DELETE /api/notificaciones — limpia solo las ya leídas del propio usuario.
export const clear = handler(async (req) => {
  const viewer = await requireViewer(req);
  await clearRead(viewer.userId);
  return { ok: true };
});
