import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { platformSettings } from "@/lib/db/schema";
import { handler, parseJson, requirePermission, zOptText } from "@/lib/server/http";
import { logAudit } from "@/lib/server/audit";

const schema = z.object({
  registrationOpen: z.boolean(),
  applicationsOpen: z.boolean(),
  loginNotice: zOptText(500),
  applicationIntro: zOptText(2000),
});

async function getSettings() {
  const [row] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
  if (row) return row;
  await db.insert(platformSettings).values({ id: 1 }).onConflictDoNothing();
  return (await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1))[0];
}

export const GET = handler(async (req) => {
  await requirePermission(req, "configuracion.gestionar");
  return { settings: await getSettings() };
});

export const PUT = handler(async (req) => {
  const viewer = await requirePermission(req, "configuracion.gestionar");
  const body = await parseJson(req, schema);
  await getSettings();
  await db.update(platformSettings).set({ ...body, updatedById: viewer.userId, updatedAt: new Date() }).where(eq(platformSettings.id, 1));
  await logAudit(viewer, { action: "configuracion.editar", entityType: "configuracion", summary: `Actualizó la configuración general (registro ${body.registrationOpen ? "abierto" : "cerrado"}, postulaciones ${body.applicationsOpen ? "abiertas" : "cerradas"})` }, req);
  return { settings: await getSettings() };
});
