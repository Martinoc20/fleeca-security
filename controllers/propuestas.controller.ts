import "server-only";
import { z } from "zod";
import { PROPOSAL_CATEGORIES, PROPOSAL_STATUS, label } from "@/lib/constants";
import { badRequest, forbidden, handler, notFound, parseJson, requirePermission, requireViewer, zUuid } from "@/controllers/base/http";
import * as Proposal from "@/models/proposal.model";
import { logAudit } from "@/models/audit.model";
import { notifyPermission, notifyUsers } from "@/models/notification.model";

type P = { id: string };

const createSchema = z.object({
  title: z.string().trim().min(3, "El título debe tener al menos 3 caracteres.").max(100),
  category: z.enum(["nueva_funcion", "mejora", "automatizacion", "diseno", "otra"]),
  description: z.string().trim().min(10, "Explica un poco más tu propuesta.").max(3000),
});

const reviewSchema = z.object({
  status: z.enum(["pendiente", "revision", "aprobada", "rechazada", "implementada"]),
  reviewNote: z.string().trim().max(1000).nullable().optional(),
});

// GET /api/propuestas — el empleado ve las suyas; los revisores ven todas.
export const list = handler(async (req) => {
  const viewer = await requireViewer(req);
  const canManage = viewer.permissions.includes("roadmap.gestionar");
  if (!canManage && !viewer.employee) return { proposals: [] };
  const rows = await Proposal.listProposals(canManage ? undefined : viewer.employee!.id);
  return { proposals: rows };
});

// POST /api/propuestas — una propuesta queda vinculada a la ficha del usuario autenticado.
export const create = handler(async (req) => {
  const viewer = await requireViewer(req);
  if (!viewer.employee) throw forbidden("Tu cuenta debe estar vinculada a una ficha de empleado para proponer ideas.");
  const body = await parseJson(req, createSchema);
  const created = await Proposal.createProposal({
    employeeId: viewer.employee.id,
    title: body.title,
    category: body.category,
    description: body.description,
  });
  await logAudit(viewer, {
    action: "roadmap.propuesta.crear",
    entityType: "roadmap_proposal",
    entityId: created.id,
    summary: `Envió la propuesta «${body.title}»`,
    metadata: { category: body.category },
  }, req);
  await notifyPermission("roadmap.gestionar", {
    title: "Nueva propuesta para el Roadmap",
    body: `${viewer.name} envió «${body.title}»`,
    link: "/roadmap",
    category: "roadmap",
  }, viewer.userId);
  return { id: created.id };
});

// PATCH /api/propuestas/[id] — solo personal con permiso de gestión puede revisar.
export const review = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "roadmap.gestionar");
  const body = await parseJson(req, reviewSchema);
  const current = await Proposal.getProposal(id);
  if (!current) throw notFound("Propuesta no encontrada.");
  const note = body.reviewNote?.trim() || null;
  await Proposal.updateProposalStatus(id, body.status, note, viewer.userId);
  await logAudit(viewer, {
    action: "roadmap.propuesta.revisar",
    entityType: "roadmap_proposal",
    entityId: id,
    summary: `Cambió «${current.title}» a ${label(PROPOSAL_STATUS, body.status)}`,
    metadata: { previousStatus: current.status, status: body.status, reviewNote: note },
  }, req);
  await notifyUsers([current.employeeUserId], {
    title: "Actualización de tu propuesta",
    body: `«${current.title}»: ${label(PROPOSAL_STATUS, body.status)}`,
    link: "/roadmap",
    category: "roadmap",
  });
  return { ok: true };
});
