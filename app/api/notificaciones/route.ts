import { z } from "zod";
import { and, count, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { handler, parseJson, requireViewer } from "@/lib/server/http";

export const GET = handler(async (req) => {
  const viewer = await requireViewer(req);
  const limit = Math.min(100, Math.max(1, Number(new URL(req.url).searchParams.get("limite") ?? 15) || 15));
  const [items, [{ unread }]] = await Promise.all([
    db.select().from(notifications).where(eq(notifications.userId, viewer.userId)).orderBy(desc(notifications.createdAt)).limit(limit),
    db.select({ unread: count() }).from(notifications).where(and(eq(notifications.userId, viewer.userId), isNull(notifications.readAt))),
  ]);
  return { notifications: items, unread };
});

const schema = z.union([z.object({ all: z.literal(true) }), z.object({ ids: z.array(z.string().uuid()).min(1).max(100) })]);

export const PATCH = handler(async (req) => {
  const viewer = await requireViewer(req);
  const body = await parseJson(req, schema);
  const scope = "all" in body ? eq(notifications.userId, viewer.userId) : and(eq(notifications.userId, viewer.userId), inArray(notifications.id, body.ids));
  await db.update(notifications).set({ readAt: new Date() }).where(and(scope, isNull(notifications.readAt)));
  return { ok: true };
});

export const DELETE = handler(async (req) => {
  const viewer = await requireViewer(req);
  // Limpia solo las notificaciones ya leídas del propio usuario.
  await db.delete(notifications).where(and(eq(notifications.userId, viewer.userId), isNotNull(notifications.readAt)));
  return { ok: true };
});
