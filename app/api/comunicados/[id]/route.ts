import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { notices } from "@/lib/db/schema";
import { handler, notFound, parseJson, requirePermission, zUuid } from "@/lib/server/http";
import { noticeSchema } from "@/lib/server/schemas";
import { logAudit } from "@/lib/server/audit";
import { notifyAllApproved, queueDiscord } from "@/lib/server/notify";

type P = { id: string };

export const PATCH = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "comunicados.gestionar");
  const body = await parseJson(req, noticeSchema.partial());
  const [current] = await db.select().from(notices).where(eq(notices.id, id)).limit(1);
  if (!current) throw notFound("Comunicado no encontrado.");
  const publishingNow = body.status === "publicado" && current.status !== "publicado";
  const update: Partial<typeof notices.$inferInsert> = { ...body };
  if (publishingNow) update.publishedAt = new Date();
  if (body.status === "borrador") update.publishedAt = null;
  await db.update(notices).set(update).where(eq(notices.id, id));
  const title = body.title ?? current.title;
  await logAudit(
    viewer,
    {
      action: publishingNow ? "comunicado.publicar" : "comunicado.editar",
      entityType: "comunicado",
      entityId: id,
      summary: publishingNow ? `Publicó el comunicado «${title}»` : body.status === "borrador" && current.status === "publicado" ? `Retiró la publicación de «${title}»` : `Editó el comunicado «${title}»`,
    },
    req,
  );
  if (publishingNow) {
    await notifyAllApproved({ title: "Nuevo comunicado", body: title, link: "/comunicados", category: "comunicados" }, viewer.userId);
    queueDiscord("notices", `📢 ${title}`, body.content ?? current.content, "/comunicados");
  }
  return { ok: true };
});

export const DELETE = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "comunicados.gestionar");
  const [current] = await db.select().from(notices).where(eq(notices.id, id)).limit(1);
  if (!current) throw notFound("Comunicado no encontrado.");
  await db.delete(notices).where(eq(notices.id, id));
  await logAudit(viewer, { action: "comunicado.eliminar", entityType: "comunicado", entityId: id, summary: `Eliminó el comunicado «${current.title}»`, metadata: { snapshot: { title: current.title, content: current.content, author: current.authorName } } }, req);
  return { ok: true };
});
