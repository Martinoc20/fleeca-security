import "server-only";
import { db, type Tx } from "@/models/db";
import { eq } from "drizzle-orm";
import { employeeRequestFiles, employeeRequests, employees, files } from "@/models/schema";

/** Archivo ya validado (tipo, tamaño y firma), listo para guardarse. */
export type CheckedFile = { name: string; mimeType: string; size: number; data: Buffer };

export async function storeFiles(list: CheckedFile[], purpose: "foto" | "adjunto", uploadedById: string, tx?: Tx) {
  if (list.length === 0) return [];
  const runner = tx ?? db;
  return runner
    .insert(files)
    .values(list.map((f) => ({ ...f, purpose, uploadedById })))
    .returning({ id: files.id, name: files.name, mimeType: files.mimeType, size: files.size });
}

export async function getFile(id: string) {
  const [row] = await db.select().from(files).where(eq(files.id, id)).limit(1);
  return row ?? null;
}

/** Cuenta propietaria de la solicitud a la que pertenece un adjunto (si existe). */
export async function attachmentOwnerUserId(fileId: string) {
  const [link] = await db
    .select({ userId: employees.userId })
    .from(employeeRequestFiles)
    .innerJoin(employeeRequests, eq(employeeRequests.id, employeeRequestFiles.requestId))
    .innerJoin(employees, eq(employees.id, employeeRequests.employeeId))
    .where(eq(employeeRequestFiles.fileId, fileId))
    .limit(1);
  return link?.userId ?? null;
}
