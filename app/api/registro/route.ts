import { z } from "zod";
import { eq } from "drizzle-orm";
import { APIError } from "better-auth/api";
import { auth, internalEmailFor } from "@/lib/auth";
import { db } from "@/lib/db";
import { platformSettings, user } from "@/lib/db/schema";
import { badRequest, conflict, forbidden, handler, parseJson, zDiscord, zText } from "@/lib/server/http";
import { logAudit } from "@/lib/server/audit";
import { notifyPermission, queueDiscord } from "@/lib/server/notify";

const schema = z.object({
  username: zDiscord,
  name: zText(80),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres.").max(128),
});

export const POST = handler(async (req) => {
  const body = await parseJson(req, schema);

  const [settings] = await db.select().from(platformSettings).limit(1);
  const bootstrap = process.env.BOOTSTRAP_ADMIN_USERNAME?.trim().toLowerCase();
  if (settings && !settings.registrationOpen && body.username !== bootstrap) {
    throw forbidden("El registro de cuentas está cerrado temporalmente.");
  }

  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.username, body.username)).limit(1);
  if (existing) throw conflict("Ese usuario ya tiene una cuenta registrada.");

  try {
    await auth.api.signUpEmail({
      body: {
        email: internalEmailFor(body.username),
        password: body.password,
        name: body.name,
        username: body.username,
      },
      headers: req.headers,
    });
  } catch (e) {
    if (e instanceof APIError) throw badRequest(e.body?.message ?? "No se pudo crear la cuenta.");
    throw e;
  }

  const [created] = await db
    .select({ id: user.id, accountStatus: user.accountStatus })
    .from(user)
    .where(eq(user.username, body.username))
    .limit(1);
  if (!created) throw badRequest("No se pudo crear la cuenta.");

  await logAudit(
    { userId: created.id, name: body.name, username: body.username },
    {
      action: "cuenta.registro",
      entityType: "cuenta",
      entityId: created.id,
      summary:
        created.accountStatus === "aprobada"
          ? `Cuenta de administrador inicial creada para @${body.username}`
          : `Nueva solicitud de cuenta de @${body.username}`,
    },
    req,
  );

  if (created.accountStatus === "pendiente") {
    await notifyPermission("cuentas.gestionar", {
      title: "Nueva solicitud de cuenta",
      body: `${body.name} (@${body.username}) solicita acceso a la plataforma.`,
      link: "/personal?tab=cuentas",
      category: "cuentas",
    });
    queueDiscord("accounts", "Nueva solicitud de cuenta", `**${body.name}** (@${body.username}) ha solicitado acceso.`, "/personal?tab=cuentas");
  }

  return { ok: true, status: created.accountStatus };
});
