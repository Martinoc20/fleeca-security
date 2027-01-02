import "server-only";
import { z } from "zod";
import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import type { Viewer } from "@/models/viewer.model";
import { getLabViewer } from "@/lib/lab-viewer";
import type { Permission } from "@/lib/constants";

import { HttpError, badRequest, forbidden, unauthorized } from "@/lib/errors";
import { clientIp } from "@/lib/request";

export { HttpError, badRequest, conflict, forbidden, notFound, unauthorized } from "@/lib/errors";
export { clientIp };

/** Protección CSRF básica: las peticiones que modifican datos deben venir del mismo origen. */
function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return; // peticiones same-origin de algunos navegadores / herramientas server-side
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    if (new URL(origin).host !== host) throw forbidden("Origen no permitido.");
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw forbidden("Origen no permitido.");
  }
}

type Ctx<P> = { params: Promise<P> };

/** Envoltorio común para Route Handlers: origen, errores tipados y respuestas JSON. */
export function handler<P = Record<string, never>>(fn: (req: Request, params: P) => Promise<unknown>) {
  return async (req: Request, ctx: Ctx<P>) => {
    // Todas las rutas de la API dependen de la sesión: nunca se prerenderizan.
    await connection();
    try {
      if (req.method !== "GET" && req.method !== "HEAD") assertSameOrigin(req);
      const params = ctx?.params ? await ctx.params : ({} as P);
      const result = await fn(req, params);
      if (result instanceof Response) return result;
      return Response.json(result ?? { ok: true });
    } catch (error) {
      // Las señales internas de Next.js (redirect, notFound, prerender) no son errores de la aplicación.
      unstable_rethrow(error);
      return errorResponse(error);
    }
  };
}

export function errorResponse(error: unknown) {
  if (error instanceof HttpError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    const path = issue?.path?.join(".");
    return Response.json({ error: issue ? `${path ? path + ": " : ""}${issue.message}` : "Datos inválidos." }, { status: 400 });
  }
  const pgCode = (error as { code?: string; cause?: { code?: string } })?.code ?? (error as { cause?: { code?: string } })?.cause?.code;
  if (pgCode === "23505") return Response.json({ error: "Ya existe un registro con esos datos (valor duplicado)." }, { status: 409 });
  if (pgCode === "23503") return Response.json({ error: "El registro está relacionado con otros datos y no puede modificarse así." }, { status: 409 });
  console.error("[api]", error);
  const setup = setupProblem(error);
  if (setup) return Response.json({ error: setup }, { status: 503 });
  return Response.json({ error: "Error interno del servidor." }, { status: 500 });
}

/**
 * Errores de instalación (variables de entorno o base de datos sin preparar).
 * Se explican al usuario para que pueda corregirlos sin acceso a los registros del servidor.
 * Nunca incluyen valores de las variables, solo qué falta.
 */
function setupProblem(error: unknown): string | null {
  const codes = new Set<string>();
  const messages: string[] = [];
  let e: unknown = error;
  for (let i = 0; e && i < 5; i++) {
    const err = e as { code?: unknown; message?: unknown; cause?: unknown; errors?: unknown[] };
    if (typeof err.code === "string") codes.add(err.code);
    if (typeof err.message === "string") messages.push(err.message);
    if (Array.isArray(err.errors)) for (const sub of err.errors) {
      const s = sub as { code?: unknown };
      if (typeof s?.code === "string") codes.add(s.code);
    }
    e = err.cause;
  }
  const text = messages.join(" ");
  const has = (...c: string[]) => c.some((x) => codes.has(x));

  if (text.includes("DATABASE_URL")) return "Configuración incompleta: falta la variable DATABASE_URL (o POSTGRES_URL) en Vercel.";
  if (text.includes("BETTER_AUTH_SECRET") || text.includes("default secret"))
    return "Configuración incompleta: falta la variable BETTER_AUTH_SECRET en Vercel.";
  if (has("42P01", "42703"))
    return "La base de datos no tiene las tablas de la plataforma. Ejecutá base-de-datos.sql en el editor SQL de la base (Supabase o Neon).";
  if (has("28P01", "28000")) return "No se pudo entrar a la base de datos: el usuario o la contraseña de DATABASE_URL no son correctos.";
  if (/tenant or user not found/i.test(text))
    return "Supabase no reconoce el usuario de DATABASE_URL. Copiá la cadena del pooler desde Supabase (Connect), con el usuario postgres.<id-del-proyecto>.";
  if (has("3D000")) return "La base de datos indicada en DATABASE_URL no existe. Corregí la variable.";
  if (has("ENOTFOUND", "ECONNREFUSED", "ETIMEDOUT", "ECONNRESET", "EAI_AGAIN") || /connection (timeout|terminated)|timeout exceeded when trying to connect/i.test(text))
    return "No se pudo conectar a la base de datos. Revisá la variable DATABASE_URL en Vercel.";
  return null;
}

export async function requireViewer(req: Request): Promise<Viewer> {
  const viewer = await getLabViewer();
  if (!viewer) throw unauthorized();
  if (viewer.accountStatus !== "aprobada") throw forbidden("Tu cuenta no está aprobada.");
  return viewer;
}

export async function requirePermission(req: Request, ...permissions: Permission[]): Promise<Viewer> {
  const viewer = await requireViewer(req);
  if (!permissions.every((p) => viewer.permissions.includes(p))) throw forbidden();
  return viewer;
}

export async function parseJson<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw badRequest("Cuerpo de la petición inválido.");
  }
  return schema.parse(body);
}

// ---------- Validadores reutilizables ----------
const trimmed = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`);
export const zText = (max = 200) => trimmed(max).min(1, "Campo obligatorio.");
export const zOptText = (max = 2000) =>
  trimmed(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));
export const zDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD).");
export const zOptDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD).")
  .optional()
  .nullable()
  .or(z.literal("").transform(() => null))
  .transform((v) => (v ? v : null));
export const zUuid = z.string().uuid("Identificador inválido.");
export const zOptUuid = z
  .string()
  .uuid("Identificador inválido.")
  .optional()
  .nullable()
  .or(z.literal("").transform(() => null))
  .transform((v) => (v ? v : null));
export const zDiscord = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.]{2,32}$/, "Usuario de Discord inválido (2-32 caracteres: letras, números, punto o guion bajo).");
export function zEnum<T extends Record<string, string>>(map: T) {
  return z.enum(Object.keys(map) as [keyof T & string, ...(keyof T & string)[]]);
}
