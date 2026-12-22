import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { CANDIDATE_STATUS, label } from "@/lib/constants";
import { clientIp, forbidden, handler, HttpError, notFound, parseJson, requirePermission, zText, zUuid } from "@/controllers/base/http";
import { candidateBaseSchema, candidateUpdateSchema, SUGGESTED_QUESTIONS } from "@/controllers/validators/rrhh";
import * as Candidate from "@/models/candidate.model";
import { findPlatformSettings } from "@/models/settings.model";
import { logAudit } from "@/models/audit.model";
import { notifyPermission, queueDiscord } from "@/models/notification.model";

type P = { id: string };

// ---------- Candidatos: /api/rrhh/candidatos ----------

export const listCandidates = handler(async (req) => {
  await requirePermission(req, "rrhh.gestionar");
  const rows = await Candidate.listCandidates();
  // El hash de IP (antiabuso del formulario público) no se expone.
  return { candidates: rows.map((c) => ({ ...c, ipHash: undefined })) };
});

export const createCandidate = handler(async (req) => {
  const viewer = await requirePermission(req, "rrhh.gestionar");
  const body = await parseJson(req, candidateBaseSchema);
  const created = await Candidate.createCandidate({ ...body, age: body.age ?? null, source: "interno", createdById: viewer.userId });
  await logAudit(viewer, { action: "rrhh.candidato.crear", entityType: "candidato", entityId: created.id, summary: `Registró al candidato ${body.fullName} (@${body.discordUsername})` }, req);
  return { id: created.id };
});

export const updateCandidate = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "rrhh.gestionar");
  const body = await parseJson(req, candidateUpdateSchema);
  const current = await Candidate.getCandidate(id);
  if (!current) throw notFound("Candidato no encontrado.");
  const { interviewDate, ...rest } = body;
  const values: Candidate.CandidateUpdate = { ...rest };
  if (interviewDate !== undefined) values.interviewDate = interviewDate ? new Date(interviewDate) : null;
  await Candidate.updateCandidate(id, values);
  const statusPart = body.status && body.status !== current.status ? `: ${label(CANDIDATE_STATUS, current.status)} → ${label(CANDIDATE_STATUS, body.status)}` : "";
  await logAudit(viewer, { action: "rrhh.candidato.editar", entityType: "candidato", entityId: id, summary: `Actualizó al candidato ${current.fullName}${statusPart}` }, req);
  return { ok: true };
});

export const deleteCandidate = handler<P>(async (req, { id }) => {
  zUuid.parse(id);
  const viewer = await requirePermission(req, "rrhh.gestionar");
  const current = await Candidate.getCandidate(id);
  if (!current) throw notFound("Candidato no encontrado.");
  await Candidate.deleteCandidate(id);
  await logAudit(viewer, { action: "rrhh.candidato.eliminar", entityType: "candidato", entityId: id, summary: `Eliminó la candidatura de ${current.fullName}` }, req);
  return { ok: true };
});

// ---------- Preguntas de entrevista: /api/rrhh/preguntas ----------

export const listQuestions = handler(async (req) => {
  await requirePermission(req, "rrhh.gestionar");
  return { questions: await Candidate.listQuestions() };
});

const questionCreateSchema = z.union([
  z.object({ preset: z.literal(true) }),
  z.object({ question: zText(500), category: zText(60).default("General") }),
]);

export const createQuestion = handler(async (req) => {
  const viewer = await requirePermission(req, "rrhh.gestionar");
  const body = await parseJson(req, questionCreateSchema);
  const max = await Candidate.maxQuestionOrder();
  if ("preset" in body) {
    const existing = await Candidate.listQuestionTexts();
    const toAdd = SUGGESTED_QUESTIONS.filter((q) => !existing.has(q.question));
    await Candidate.insertQuestions(toAdd.map((q, i) => ({ ...q, sortOrder: max + i + 1 })));
    await logAudit(viewer, { action: "rrhh.preguntas.cargar", entityType: "rrhh", summary: `Cargó ${toAdd.length} preguntas sugeridas de entrevista` }, req);
    return { added: toAdd.length };
  }
  const [created] = await Candidate.insertQuestions([{ question: body.question, category: body.category, sortOrder: max + 1 }]);
  await logAudit(viewer, { action: "rrhh.preguntas.crear", entityType: "rrhh", entityId: created.id, summary: `Añadió la pregunta de entrevista «${body.question.slice(0, 80)}»` }, req);
  return { id: created.id };
});

const questionUpdateSchema = z
  .object({
    question: zText(500),
    category: zText(60),
    active: z.boolean(),
    sortOrder: z.coerce.number().int().min(0).max(10000),
  })
  .partial();

function parseQuestionId(id: string) {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) throw notFound("Pregunta no encontrada.");
  return n;
}

export const updateQuestion = handler<P>(async (req, { id }) => {
  const viewer = await requirePermission(req, "rrhh.gestionar");
  const qid = parseQuestionId(id);
  const body = await parseJson(req, questionUpdateSchema);
  if (!(await Candidate.updateQuestion(qid, body))) throw notFound("Pregunta no encontrada.");
  await logAudit(viewer, { action: "rrhh.preguntas.editar", entityType: "rrhh", entityId: qid, summary: "Editó una pregunta de entrevista" }, req);
  return { ok: true };
});

export const deleteQuestion = handler<P>(async (req, { id }) => {
  const viewer = await requirePermission(req, "rrhh.gestionar");
  const qid = parseQuestionId(id);
  const question = await Candidate.deleteQuestion(qid);
  if (question === null) throw notFound("Pregunta no encontrada.");
  await logAudit(viewer, { action: "rrhh.preguntas.eliminar", entityType: "rrhh", entityId: qid, summary: `Eliminó la pregunta «${question.slice(0, 80)}»` }, req);
  return { ok: true };
});

// ---------- Formulario público de postulación: /api/postulacion ----------

const applicationSchema = candidateBaseSchema.extend({
  // Campo trampa para bots: debe llegar vacío.
  website: z.string().max(0).optional().or(z.literal("")),
  accept: z.literal(true, { message: "Debes aceptar el tratamiento de los datos de la postulación." }),
});

export const apply = handler(async (req) => {
  const settings = await findPlatformSettings();
  if (settings && !settings.applicationsOpen) throw forbidden("Las postulaciones están cerradas en este momento.");
  const body = await parseJson(req, applicationSchema);

  const ip = clientIp(req) ?? "desconocida";
  const ipHash = createHash("sha256").update(`${ip}:${process.env.BETTER_AUTH_SECRET ?? ""}`).digest("hex");
  const since = new Date(Date.now() - 60 * 60 * 1000);
  if ((await Candidate.countRecentByIpHash(ipHash, since)) >= 3) throw new HttpError(429, "Demasiadas postulaciones desde tu conexión. Inténtalo más tarde.");
  if (await Candidate.findOpenApplication(body.discordUsername)) throw new HttpError(409, "Ya existe una postulación en curso con ese usuario de Discord.");

  const created = await Candidate.createCandidate({
    fullName: body.fullName,
    discordUsername: body.discordUsername,
    phone: body.phone,
    age: body.age ?? null,
    experience: body.experience,
    availability: body.availability,
    motivation: body.motivation,
    source: "formulario",
    ipHash,
  });

  await logAudit(null, { action: "rrhh.postulacion", entityType: "candidato", entityId: created.id, summary: `Postulación recibida de ${body.fullName} (@${body.discordUsername})` }, req);
  await notifyPermission("rrhh.gestionar", { title: "Nueva postulación", body: `${body.fullName} (@${body.discordUsername}) envió una postulación.`, link: "/rrhh", category: "rrhh" });
  queueDiscord("personnel", "Nueva postulación", `**${body.fullName}** (@${body.discordUsername}) envió una postulación.`, "/rrhh");
  return { ok: true };
});
