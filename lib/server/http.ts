import "server-only";
import { z } from "zod";
import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { loadViewer, type Viewer } from "@/lib/server/viewer";
import type { Permission } from "@/lib/constants";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const unauthorized = () => new HttpError(401, "Debes iniciar sesión.");
export const forbidden = (msg = "No tienes permisos para realizar esta acción.") => new HttpError(403, msg);
export const notFound = (msg = "Registro no encontrado.") => new HttpError(404, msg);
export const badRequest = (msg: string) => new HttpError(400, msg);
export const conflict = (msg: string) => new HttpError(409, msg);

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
  return Response.json({ error: "Error interno del servidor." }, { status: 500 });
}

export async function requireViewer(req: Request): Promise<Viewer> {
  const viewer = await loadViewer(req.headers);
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

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null;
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
