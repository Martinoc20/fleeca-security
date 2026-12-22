import { createHash } from "node:crypto";
import { z } from "zod";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { candidates, platformSettings } from "@/lib/db/schema";
import { clientIp, forbidden, handler, HttpError, parseJson } from "@/lib/server/http";
import { candidateBaseSchema } from "@/lib/server/hr";
import { logAudit } from "@/lib/server/audit";
import { notifyPermission, queueDiscord } from "@/lib/server/notify";

const schema = candidateBaseSchema.extend({
  // Campo trampa para bots: debe llegar vacío.
  website: z.string().max(0).optional().or(z.literal("")),
  accept: z.literal(true, { message: "Debes aceptar el tratamiento de los datos de la postulación." }),
});

/** Formulario público de postulación (Formulario de registro de RRHH). */
export const POST = handler(async (req) => {
  const [settings] = await db.select().from(platformSettings).limit(1);
  if (settings && !settings.applicationsOpen) throw forbidden("Las postulaciones están cerradas en este momento.");
  const body = await parseJson(req, schema);

  const ip = clientIp(req) ?? "desconocida";
  const ipHash = createHash("sha256").update(`${ip}:${process.env.BETTER_AUTH_SECRET ?? ""}`).digest("hex");
  const since = new Date(Date.now() - 60 * 60 * 1000);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(candidates)
    .where(and(eq(candidates.ipHash, ipHash), gte(candidates.createdAt, since)));
  if (count >= 3) throw new HttpError(429, "Demasiadas postulaciones desde tu conexión. Inténtalo más tarde.");

  const [pending] = await db
    .select({ id: candidates.id })
    .from(candidates)
    .where(and(eq(candidates.discordUsername, body.discordUsername), sql`${candidates.status} in ('nuevo','entrevista')`))
    .limit(1);
  if (pending) throw new HttpError(409, "Ya existe una postulación en curso con ese usuario de Discord.");

  const [created] = await db
    .insert(candidates)
    .values({
      fullName: body.fullName,
      discordUsername: body.discordUsername,
      phone: body.phone,
      age: body.age ?? null,
      experience: body.experience,
      availability: body.availability,
      motivation: body.motivation,
      source: "formulario",
      ipHash,
    })
    .returning({ id: candidates.id });

  await logAudit(null, { action: "rrhh.postulacion", entityType: "candidato", entityId: created.id, summary: `Postulación recibida de ${body.fullName} (@${body.discordUsername})` }, req);
  await notifyPermission("rrhh.gestionar", { title: "Nueva postulación", body: `${body.fullName} (@${body.discordUsername}) envió una postulación.`, link: "/rrhh", category: "rrhh" });
  queueDiscord("personnel", "Nueva postulación", `**${body.fullName}** (@${body.discordUsername}) envió una postulación.`, "/rrhh");
  return { ok: true };
});
