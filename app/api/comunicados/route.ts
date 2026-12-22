import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { notices } from "@/lib/db/schema";
import { handler, parseJson, requirePermission, requireViewer } from "@/lib/server/http";
import { noticeSchema } from "@/lib/server/schemas";
import { logAudit } from "@/lib/server/audit";
import { notifyAllApproved, queueDiscord } from "@/lib/server/notify";

export const GET = handler(async (req) => {
  const viewer = await requireViewer(req);
  const manage = viewer.permissions.includes("comunicados.gestionar");
  const rows = await db
    .select()
    .from(notices)
    .where(manage ? undefined : eq(notices.status, "publicado"))
    .orderBy(desc(notices.pinned), desc(notices.publishedAt), desc(notices.createdAt));
  return { notices: rows };
});

export const POST = handler(async (req) => {
  const viewer = await requirePermission(req, "comunicados.gestionar");
  const body = await parseJson(req, noticeSchema);
  const published = body.status === "publicado";
  const [created] = await db
    .insert(notices)
    .values({
      ...body,
      authorId: viewer.userId,
      authorName: viewer.employee ? `${viewer.name} · ${viewer.employee.rankName}` : viewer.name,
      publishedAt: published ? new Date() : null,
    })
    .returning({ id: notices.id });
  await logAudit(viewer, { action: published ? "comunicado.publicar" : "comunicado.crear", entityType: "comunicado", entityId: created.id, summary: `${published ? "Publicó" : "Creó el borrador de"} el comunicado «${body.title}»` }, req);
  if (published) {
    await notifyAllApproved({ title: "Nuevo comunicado", body: body.title, link: "/comunicados", category: "comunicados" }, viewer.userId);
    queueDiscord("notices", `📢 ${body.title}`, body.content, "/comunicados");
  }
  return { id: created.id };
});
