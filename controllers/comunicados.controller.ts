import "server-only";
import { handler, notFound, parseJson, requirePermission, requireViewer, zUuid } from "@/controllers/base/http";
import { noticeSchema } from "@/controllers/validators/schemas";
import * as Notice from "@/models/notice.model";
import { logAudit } from "@/models/audit.model";
import { notifyAllApproved, queueDiscord } from "@/models/notification.model";

type P = { id: string };

// GET /api/comunicados — los borradores solo los ve quien gestiona comunicados.
export const list = handler(async (req) => {
  const viewer = await requireViewer(req);
  const manage = viewer.permissions.includes("comunicados.gestionar");
  return { notices: await Notice.listNotices(!manage) };
});

// POST /api/comunicados
export const create = handler(async (req) => {
  const viewer = await requirePermission(req, "comunicados.gestionar");
  const body = await parseJson(req, noticeSchema);
  const published = body.status === "publicado";
  const created = await Notice.createNotice({
    ...body,
    authorId: viewer.userId,
    authorName: viewer.employee ? `${viewer.name} · ${viewer.employee.rankName}` : viewer.name,
    publishedAt: published ? new Date() : null,
  });
  await logAudit(viewer, { action: published ? "comunicado.publicar" : "comunicado.crear", entityType: "comunicado", entityId: created.id, summary: `${published ? "Publicó" : "Creó el borrador de"} el comunicado «${body.title}»` }, req);
  if (published) {
    await notifyAllApproved({ title: "Nuevo comunicado", body: body.title, link: "/comunicados", category: "comunicados" }, viewer.userId);
    queueDiscord("notices", `📢 ${body.title}`, body.content, "/comunicados");
  }
  return { id: created.id };
});

// PATCH /api/comunicados/[id]
export const update = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "comunicados.gestionar");
  const body = await parseJson(req, noticeSchema.partial());
  const current = await Notice.getNotice(id);
  if (!current) throw notFound("Comunicado no encontrado.");
  const publishingNow = body.status === "publicado" && current.status !== "publicado";
  const values: Notice.NoticeUpdate = { ...body };
  if (publishingNow) values.publishedAt = new Date();
  if (body.status === "borrador") values.publishedAt = null;
  await Notice.updateNotice(id, values);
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

// DELETE /api/comunicados/[id]
export const remove = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "comunicados.gestionar");
  const current = await Notice.getNotice(id);
  if (!current) throw notFound("Comunicado no encontrado.");
  await Notice.deleteNotice(id);
  await logAudit(viewer, { action: "comunicado.eliminar", entityType: "comunicado", entityId: id, summary: `Eliminó el comunicado «${current.title}»`, metadata: { snapshot: { title: current.title, content: current.content, author: current.authorName } } }, req);
  return { ok: true };
});
