import "server-only";
import { z } from "zod";
import { forbidden, handler, parseJson, requirePermission, requireViewer } from "@/controllers/base/http";
import { logAudit } from "@/models/audit.model";
import { listRoadmapVersions, saveRoadmapVersions } from "@/models/roadmap-version.model";

const versionSchema = z.object({
  version: z.string().trim().min(1).max(20).regex(/^\\d+\\.\\d+\\.\\d+$/, "Usa el formato X.Y.Z."),
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500),
  status: z.enum(["Planificada", "En desarrollo", "En pruebas", "Completada", "Pausada"]),
  current: z.boolean(),
  featured: z.boolean(),
  icon: z.enum(["CheckCircle2", "Workflow", "GraduationCap", "Sparkles", "Building2", "Lightbulb"]),
  items: z.array(z.string().trim().min(1).max(240)).max(30),
});
const saveSchema = z.object({ versions: z.array(versionSchema).min(1).max(40) }).superRefine(({ versions }, ctx) => {
  const seen = new Set<string>();
  let currentCount = 0;
  for (const [index, version] of versions.entries()) {
    if (seen.has(version.version)) ctx.addIssue({ code: "custom", path: ["versions", index, "version"], message: "No puede repetirse una versión." });
    seen.add(version.version);
    if (version.current) currentCount += 1;
  }
  if (currentCount > 1) ctx.addIssue({ code: "custom", path: ["versions"], message: "Solo puede existir una versión actual." });
});

export const list = handler(async (req) => {
  const viewer = await requireViewer(req);
  const versions = await listRoadmapVersions();
  return { versions };
});

export const save = handler(async (req) => {
  const viewer = await requirePermission(req, "roadmap.gestionar");
  const body = await parseJson(req, saveSchema);
  await saveRoadmapVersions(body.versions.map((version, index) => ({ ...version, sortOrder: index })), viewer.userId);
  await logAudit(viewer, {
    action: "roadmap.versiones.editar",
    entityType: "roadmap",
    summary: "Actualizó las versiones y elementos del Roadmap",
    metadata: { versions: body.versions.map((version) => version.version) },
  }, req);
  return { ok: true };
});
