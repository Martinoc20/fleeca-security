import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { employees, files } from "@/lib/db/schema";
import { badRequest, forbidden, handler, requireViewer, zUuid } from "@/lib/server/http";
import { loadManageableEmployee } from "@/lib/server/employees";
import { checkPhoto, storeFiles } from "@/lib/server/files";
import { logAudit } from "@/lib/server/audit";

type P = { id: string };

async function authorize(req: Request, id: string) {
  zUuid.parse(id);
  const viewer = await requireViewer(req);
  const isSelf = viewer.employee?.id === id;
  if (!isSelf && !viewer.permissions.includes("personal.editar")) throw forbidden();
  const emp = await loadManageableEmployee(viewer, id, { allowSelf: true });
  return { viewer, emp };
}

export const POST = handler<P>(async (req, { id }) => {
  const { viewer, emp } = await authorize(req, id);
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw badRequest("Adjunta una imagen.");
  const checked = await checkPhoto(file);

  const [current] = await db.select({ photoFileId: employees.photoFileId }).from(employees).where(eq(employees.id, id)).limit(1);
  const fileId = await db.transaction(async (tx) => {
    const [stored] = await storeFiles([checked], "foto", viewer.userId, tx);
    await tx.update(employees).set({ photoFileId: stored.id }).where(eq(employees.id, id));
    if (current?.photoFileId) await tx.delete(files).where(eq(files.id, current.photoFileId));
    await logAudit(viewer, { action: "empleado.foto", entityType: "empleado", entityId: id, summary: `Actualizó la fotografía de ${emp.fullName}` }, req, tx);
    return stored.id;
  });
  return { ok: true, fileId };
});

export const DELETE = handler<P>(async (req, { id }) => {
  const { viewer, emp } = await authorize(req, id);
  const [current] = await db.select({ photoFileId: employees.photoFileId }).from(employees).where(eq(employees.id, id)).limit(1);
  if (current?.photoFileId) {
    await db.transaction(async (tx) => {
      await tx.update(employees).set({ photoFileId: null }).where(eq(employees.id, id));
      await tx.delete(files).where(eq(files.id, current.photoFileId!));
      await logAudit(viewer, { action: "empleado.foto", entityType: "empleado", entityId: id, summary: `Eliminó la fotografía de ${emp.fullName}` }, req, tx);
    });
  }
  return { ok: true };
});
