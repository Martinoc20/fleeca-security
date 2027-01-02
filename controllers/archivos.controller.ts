import "server-only";
import { IMAGE_MIME } from "@/lib/constants";
import { forbidden, handler, notFound, requireViewer, zUuid } from "@/controllers/base/http";
import { attachmentOwnerUserId, getFile } from "@/models/file.model";
import { canAccessDivisionManual, getDivisionApplicationReviewerUserId } from "@/models/divisions.model";
import { canAccessAcademyMaterial } from "@/models/academy.model";

type P = { id: string };

/** GET /api/archivos/[id] — fotos para usuarios aprobados; adjuntos solo para su autor o revisores. */
export const download = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requireViewer(req);
  const file = await getFile(id);
  if (!file) throw notFound("Archivo no encontrado.");
  if (file.purpose === "adjunto") {
    const allowed =
      viewer.permissions.includes("solicitudes.revisar") || viewer.permissions.includes("configuracion.gestionar") || (await attachmentOwnerUserId(id)) === viewer.userId || (await getDivisionApplicationReviewerUserId(id)) === viewer.userId || (await canAccessAcademyMaterial(id)) || (!!viewer.employee && await canAccessDivisionManual(id,viewer.employee.id)) || file.uploadedById === viewer.userId;
    if (!allowed) throw forbidden();
  }
  const isImage = (IMAGE_MIME as readonly string[]).includes(file.mimeType);
  const asDownload = new URL(req.url).searchParams.get("descargar") === "1";
  const disposition = isImage && !asDownload ? "inline" : "attachment";
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.size),
      "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      "Cache-Control": "private, max-age=300",
    },
  });
});
