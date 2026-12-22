import "server-only";
import { db, type Tx } from "@/lib/db";
import { files } from "@/lib/db/schema";
import {
  ATTACHMENT_MIME,
  IMAGE_MIME,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
  MAX_PHOTO_BYTES,
  MAX_TOTAL_UPLOAD_BYTES,
} from "@/lib/constants";
import { badRequest } from "@/lib/server/http";

type Checked = { name: string; mimeType: string; size: number; data: Buffer };

/** Verifica la firma real del archivo para que el tipo declarado no pueda falsificarse. */
function matchesSignature(mime: string, buf: Buffer) {
  const starts = (...bytes: number[]) => bytes.every((b, i) => buf[i] === b);
  switch (mime) {
    case "image/png":
      return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case "image/jpeg":
      return starts(0xff, 0xd8, 0xff);
    case "image/gif":
      return buf.subarray(0, 6).toString("ascii") === "GIF87a" || buf.subarray(0, 6).toString("ascii") === "GIF89a";
    case "image/webp":
      return buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
    case "application/pdf":
      return buf.subarray(0, 5).toString("ascii") === "%PDF-";
    case "text/plain":
      return !buf.subarray(0, 4096).includes(0); // sin bytes nulos
    default:
      return false;
  }
}

function safeName(name: string) {
  const cleaned = name.replace(/[\\/\r\n\t"<>:|?*\x00-\x1f]/g, "_").trim().slice(0, 120);
  return cleaned || "archivo";
}

async function checkFile(file: File, allowed: readonly string[], maxBytes: number): Promise<Checked> {
  if (!allowed.includes(file.type)) throw badRequest(`Tipo de archivo no permitido: ${file.name}.`);
  if (file.size === 0) throw badRequest(`El archivo ${file.name} está vacío.`);
  if (file.size > maxBytes) throw badRequest(`El archivo ${file.name} supera ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  const data = Buffer.from(await file.arrayBuffer());
  if (!matchesSignature(file.type, data)) throw badRequest(`El contenido de ${file.name} no coincide con su tipo.`);
  return { name: safeName(file.name), mimeType: file.type, size: data.length, data };
}

export async function checkAttachments(list: File[]) {
  const real = list.filter((f) => f && f.size > 0);
  if (real.length > MAX_ATTACHMENTS) throw badRequest(`Máximo ${MAX_ATTACHMENTS} archivos por solicitud.`);
  const total = real.reduce((s, f) => s + f.size, 0);
  if (total > MAX_TOTAL_UPLOAD_BYTES) throw badRequest("El total de los archivos supera 4 MB.");
  return Promise.all(real.map((f) => checkFile(f, Object.keys(ATTACHMENT_MIME), MAX_ATTACHMENT_BYTES)));
}

export async function checkPhoto(file: File) {
  return checkFile(file, IMAGE_MIME, MAX_PHOTO_BYTES);
}

export async function storeFiles(list: Checked[], purpose: "foto" | "adjunto", uploadedById: string, tx?: Tx) {
  if (list.length === 0) return [];
  const runner = tx ?? db;
  return runner
    .insert(files)
    .values(list.map((f) => ({ ...f, purpose, uploadedById })))
    .returning({ id: files.id, name: files.name, mimeType: files.mimeType, size: files.size });
}
