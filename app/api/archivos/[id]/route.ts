import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { employeeRequestFiles, employeeRequests, employees, files } from "@/lib/db/schema";
import { IMAGE_MIME } from "@/lib/constants";
import { forbidden, handler, notFound, requireViewer, zUuid } from "@/lib/server/http";

type P = { id: string };

/** Descarga protegida de archivos: fotos para usuarios aprobados; adjuntos solo para su autor o revisores. */
export const GET = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requireViewer(req);
  const [file] = await db.select().from(files).where(eq(files.id, id)).limit(1);
  if (!file) throw notFound("Archivo no encontrado.");

  if (file.purpose === "adjunto") {
    const [link] = await db
      .select({ employeeId: employeeRequests.employeeId, userId: employees.userId })
      .from(employeeRequestFiles)
      .innerJoin(employeeRequests, eq(employeeRequests.id, employeeRequestFiles.requestId))
      .innerJoin(employees, eq(employees.id, employeeRequests.employeeId))
      .where(eq(employeeRequestFiles.fileId, id))
      .limit(1);
    const allowed = viewer.permissions.includes("solicitudes.revisar") || (link && link.userId === viewer.userId) || file.uploadedById === viewer.userId;
    if (!allowed) throw forbidden();
  }

  const isImage = (IMAGE_MIME as readonly string[]).includes(file.mimeType);
  const download = new URL(req.url).searchParams.get("descargar") === "1";
  const disposition = isImage && !download ? "inline" : "attachment";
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
