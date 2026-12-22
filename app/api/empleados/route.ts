import { z } from "zod";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { candidates, employees, ranks, user } from "@/lib/db/schema";
import { EMPLOYEE_STATUS } from "@/lib/constants";
import {
  badRequest,
  conflict,
  forbidden,
  handler,
  parseJson,
  requirePermission,
  zDate,
  zDiscord,
  zEnum,
  zOptText,
  zText,
} from "@/lib/server/http";
import { canActOnRank } from "@/lib/server/viewer";
import { getRankById } from "@/lib/server/employees";
import { logAudit } from "@/lib/server/audit";
import { notifyUsers, queueDiscord } from "@/lib/server/notify";

export const GET = handler(async (req) => {
  await requirePermission(req, "personal.ver");
  const rows = await db
    .select({
      id: employees.id,
      fullName: employees.fullName,
      discordUsername: employees.discordUsername,
      badgeNumber: employees.badgeNumber,
      status: employees.status,
      joinedAt: employees.joinedAt,
      rankId: employees.rankId,
      rankName: ranks.name,
      rankPosition: ranks.position,
      userId: employees.userId,
      accountUsername: user.username,
    })
    .from(employees)
    .innerJoin(ranks, eq(ranks.id, employees.rankId))
    .leftJoin(user, eq(user.id, employees.userId))
    .orderBy(asc(ranks.position), asc(employees.fullName));
  return { employees: rows };
});

const createSchema = z.object({
  fullName: zText(80),
  discordUsername: zDiscord,
  rankId: z.coerce.number().int().positive(),
  status: zEnum(EMPLOYEE_STATUS).default("activo"),
  joinedAt: zDate,
  badgeNumber: zOptText(20),
  phone: zOptText(30),
  notes: zOptText(2000),
  linkUserId: z.string().optional().nullable(),
  candidateId: z.string().uuid().optional().nullable(),
});

export const POST = handler(async (req) => {
  const viewer = await requirePermission(req, "personal.crear");
  const body = await parseJson(req, createSchema);
  if (body.candidateId && !viewer.permissions.includes("rrhh.gestionar")) throw forbidden("No tienes permiso para contratar candidatos.");

  const rank = await getRankById(body.rankId);
  if (!rank) throw badRequest("Rango inválido.");
  if (!canActOnRank(viewer, rank.position)) throw forbidden("No puedes registrar empleados con un rango igual o superior al tuyo.");

  const [dup] = await db
    .select({ id: employees.id, fullName: employees.fullName })
    .from(employees)
    .where(eq(employees.discordUsername, body.discordUsername))
    .limit(1);
  if (dup) throw conflict(`Ya existe un empleado con el usuario de Discord @${body.discordUsername} (${dup.fullName}).`);

  // Vinculación con una cuenta existente (explícita o por coincidencia exacta de usuario).
  let linkUserId: string | null = null;
  const canLink = viewer.permissions.includes("cuentas.gestionar");
  const wanted = body.linkUserId || null;
  if (wanted && !canLink) throw forbidden("No tienes permiso para vincular cuentas.");
  const [candidateAccount] = await db
    .select({ id: user.id, username: user.username, status: user.accountStatus })
    .from(user)
    .leftJoin(employees, eq(employees.userId, user.id))
    .where(and(wanted ? eq(user.id, wanted) : eq(user.username, body.discordUsername), isNull(employees.id)))
    .limit(1);
  if (wanted && !candidateAccount) throw badRequest("La cuenta seleccionada no existe o ya está vinculada.");
  if (candidateAccount && canLink && candidateAccount.status === "aprobada") linkUserId = candidateAccount.id;

  const [created] = await db
    .insert(employees)
    .values({
      fullName: body.fullName,
      discordUsername: body.discordUsername,
      rankId: rank.id,
      status: body.status,
      joinedAt: body.joinedAt,
      badgeNumber: body.badgeNumber,
      phone: body.phone,
      notes: body.notes,
      userId: linkUserId,
      createdById: viewer.userId,
    })
    .returning({ id: employees.id });

  if (body.candidateId) {
    await db
      .update(candidates)
      .set({ status: "contratado", employeeId: created.id })
      .where(eq(candidates.id, body.candidateId));
  }

  await logAudit(
    viewer,
    {
      action: "empleado.crear",
      entityType: "empleado",
      entityId: created.id,
      summary: `Registró al empleado ${body.fullName} (@${body.discordUsername}) con rango ${rank.name}${linkUserId ? " y lo vinculó a su cuenta" : ""}`,
      metadata: { rank: rank.name, linkedUserId: linkUserId },
    },
    req,
  );
  if (linkUserId) {
    await notifyUsers([linkUserId], {
      title: "Ficha de empleado vinculada",
      body: `Tu cuenta se vinculó a la ficha de empleado con rango ${rank.name}.`,
      link: `/personal/${created.id}`,
      category: "personal",
    });
  }
  queueDiscord("personnel", "Nuevo integrante", `**${body.fullName}** se incorpora con el rango **${rank.name}**.`, `/personal/${created.id}`);

  return { id: created.id, linked: !!linkUserId };
});
