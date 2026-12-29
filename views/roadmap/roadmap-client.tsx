"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  GraduationCap,
  Lightbulb,
  Send,
  Sparkles,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { PROPOSAL_CATEGORIES, PROPOSAL_STATUS, label, type ProposalCategory, type ProposalStatus } from "@/lib/constants";
import { fmtDateTime } from "@/lib/format";
import { api, Modal, useAction } from "@/views/components/fleeca/feedback";
import { Badge, Button, EmptyState, Input, PageHeader, Panel, Select, TextArea } from "@/views/components/fleeca/ui";

type Proposal = {
  id: string;
  title: string;
  category: ProposalCategory;
  description: string;
  status: ProposalStatus;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  employeeName: string;
  rankName: string;
  reviewerName: string | null;
};

type RoadmapVersion = {
  version: string; title: string; description: string; status: string;
  current: boolean; featured: boolean; icon: string; items: string[];
};
type VersionDraft = Omit<RoadmapVersion, "items"> & { itemsText: string };
const ROADMAP_ICONS: Record<string, LucideIcon> = {
  CheckCircle2, Workflow, GraduationCap, Sparkles, Building2, Lightbulb,
};

const versions: RoadmapVersion[] = [
  {
    version: "2.1.0",
    title: "Estructura y herramientas",
    description: "La actualización actual de Fleeca Security.",
    status: "Completada",
    current: true,
    featured: false,
    icon: "CheckCircle2",
    items: [
      "Centro de RRHH y guía de contratación.",
      "Expedientes e historial del personal.",
      "Notificaciones y solicitudes administrativas.",
      "Gestión avanzada de vehículos y auditoría.",
      "Dashboard renovado y herramientas de Cúpula.",
    ],
  },
  {
    version: "2.2.0",
    title: "Automatización",
    description: "Menos tareas manuales y mejor conexión con Discord.",
    status: "Planificada",
    current: false,
    featured: false,
    icon: "Workflow",
    items: [
      "Notificaciones automáticas de ascensos.",
      "Avisos de ausencias y bajas de actividad.",
      "Recordatorios de encargos.",
      "Comandos administrativos.",
      "Citaciones automatizadas para reclutamiento.",
    ],
  },
  {
    version: "2.3.0",
    title: "Desarrollo empresarial",
    description: "Formación, crecimiento y desarrollo del personal.",
    status: "Planificada",
    current: false,
    featured: true,
    icon: "GraduationCap",
    items: [
      "Fleeca Academy: academia interna de formación.",
      "Formación teórica en protocolos de seguridad, prevención y responsabilidades.",
      "Cursos internos para RRHH y formación administrativa.",
      "Instructores autorizados, sesiones, asistencia y evaluaciones.",
      "Constancias de formación vinculadas al expediente del empleado.",
      "Requisitos formativos para optar a determinados ascensos.",
      "Gestión y seguimiento de departamentos.",
    ],
  },
  {
    version: "2.4.0",
    title: "Experiencia del empleado",
    description: "Una plataforma más personal y útil para cada integrante.",
    status: "Planificada",
    current: false,
    featured: false,
    icon: "Sparkles",
    items: [
      "Perfiles personalizables.",
      "Reconocimientos visibles e historial laboral.",
      "Centro de notificaciones mejorado.",
      "Biblioteca de documentos y tutoriales.",
    ],
  },
  {
    version: "2.5.0",
    title: "Gestión avanzada",
    description: "Más herramientas para administrar los recursos de Fleeca.",
    status: "Planificada",
    current: false,
    featured: false,
    icon: "Building2",
    items: [
      "Administración de departamentos.",
      "Gestión de recursos empresariales.",
      "Seguimiento del mantenimiento de vehículos.",
      "Informes administrativos y exportación de reportes.",
      "Estadísticas históricas.",
    ],
  },
];

const statusTone: Record<ProposalStatus, "blue" | "amber" | "green" | "rose" | "gray"> = {
  pendiente: "blue",
  revision: "amber",
  aprobada: "green",
  rechazada: "rose",
  implementada: "green",
};

export function RoadmapClient({
  proposals,
  canManage,
  canSubmit,
  initialVersions,
}: {
  proposals: Proposal[];
  canManage: boolean;
  canSubmit: boolean;
  initialVersions: RoadmapVersion[];
}) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ProposalCategory>("nueva_funcion");
  const [description, setDescription] = useState("");
  const [statusDrafts, setStatusDrafts] = useState<Record<string, ProposalStatus>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [roadmapVersions, setRoadmapVersions] = useState<RoadmapVersion[]>(initialVersions.length ? initialVersions : versions);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draft, setDraft] = useState<VersionDraft | null>(null);

  const openVersionEditor = (version?: RoadmapVersion) => {
    const value = version ?? { version: "", title: "", description: "", status: "Planificada", current: false, featured: false, icon: "Workflow", items: [] };
    setEditingKey(version?.version ?? null);
    setDraft({ ...value, itemsText: value.items.join("\n") });
    setEditorOpen(true);
  };

  const saveVersionDraft = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft) return;
    const next: RoadmapVersion = { version: draft.version.trim(), title: draft.title.trim(), description: draft.description.trim(), status: draft.status, current: draft.current, featured: draft.featured, icon: draft.icon, items: draft.itemsText.split("\n").map((item) => item.trim()).filter(Boolean) };
    setRoadmapVersions((current) => {
      const withoutEdited = editingKey ? current.filter((item) => item.version !== editingKey) : current;
      const normalized = next.current ? withoutEdited.map((item) => ({ ...item, current: false })) : withoutEdited;
      return [...normalized, next].sort((a, b) => a.version.localeCompare(b.version, undefined, { numeric: true }));
    });
    setEditorOpen(false);
    setDraft(null);
  };

  const persistRoadmap = async () => {
    const result = await run(() => api("/api/roadmap/versiones", { method: "PUT", body: { versions: roadmapVersions } }), "El Roadmap fue actualizado.");
    if (result) router.refresh();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = await run(
      () => api<{ id: string }>("/api/propuestas", { body: { title, category, description } }),
      "Tu propuesta fue enviada para revisión.",
    );
    if (result) {
      setFormOpen(false);
      setTitle("");
      setCategory("nueva_funcion");
      setDescription("");
      router.refresh();
    }
  };

  const review = async (proposal: Proposal) => {
    const status = statusDrafts[proposal.id] ?? proposal.status;
    const result = await run(
      () => api(`/api/propuestas/${proposal.id}`, {
        method: "PATCH",
        body: { status, reviewNote: notes[proposal.id] ?? proposal.reviewNote },
      }),
      "La revisión de la propuesta fue guardada.",
    );
    if (result) router.refresh();
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title="Roadmap de Fleeca"
        description="Conoce las próximas actualizaciones y participa en la evolución de la plataforma."
        action={<div className="flex flex-wrap gap-2">{canManage && <><Button variant="subtle" onClick={() => openVersionEditor()}><Lightbulb size={15} /> Añadir versión</Button><Button onClick={persistRoadmap} loading={pending}>Guardar Roadmap</Button></>}{canSubmit && <Button onClick={() => setFormOpen(true)}><Lightbulb size={16} /> Proponer una idea</Button>}</div>}
      />

      <Panel className="overflow-hidden border-0 bg-[#10291c] p-6 text-white dark:bg-[#10291c] md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <Badge tone="green">Plan de desarrollo</Badge>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight md:text-4xl">El futuro de Fleeca se construye en equipo.</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-100/75">
              Consulta las funciones previstas para cada versión y comparte ideas para seguir mejorando la experiencia de todos.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-100/60">Versión actual</p>
            <p className="mt-2 text-3xl font-extrabold">{roadmapVersions.find((v) => v.current)?.version ?? "—"}</p>
            <div className="mt-3 flex items-center gap-2 text-xs text-emerald-100"><CheckCircle2 size={14} /> Completada</div>
          </div>
        </div>
        <div className="mt-7 h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-full rounded-full bg-[#71d69a]" />
        </div>
        <p className="mt-2 text-[10px] text-emerald-100/60">La siguiente etapa prevista es la versión 2.2.0.</p>
      </Panel>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold">Próximas versiones</h2>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Las funciones pueden ajustarse durante la planificación.</p>
        </div>
        <div className="space-y-4">
          {roadmapVersions.map((version) => {
            const Icon = ROADMAP_ICONS[version.icon] ?? Workflow;
            return (
              <Panel key={version.version} className={`overflow-hidden p-0 ${version.featured ? "border-[#83c99a] ring-1 ring-[#83c99a]/30 dark:border-[#39744b]" : ""}`}>
                <details open={version.current} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 md:p-6 [&::-webkit-details-marker]:hidden">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${version.current ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300" : "bg-[#f0f6f2] text-[#087c45] dark:bg-[#20372a] dark:text-[#79d99e]"}`}>
                        <Icon size={21} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold">{version.version} · {version.title}</h3>
                          <Badge tone={version.current ? "green" : version.featured ? "violet" : "gray"}>{version.status}</Badge>
                          {version.featured && <Badge tone="green">Destacada</Badge>}
                        </div>
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{version.description}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-[#087c45] group-open:rotate-180 dark:text-[#79d99e]">⌄</span>
                  </summary>
                  <div className="border-t border-[#edf0ee] px-5 pb-5 pt-4 dark:border-[#2b3b30] md:px-6">
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {version.items.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-xs leading-5 text-gray-600 dark:text-gray-300">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#15945a]" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
                {canManage && <div className="flex justify-end border-t border-[#edf0ee] px-5 py-2 dark:border-[#2b3b30]"><Button size="sm" variant="subtle" onClick={() => openVersionEditor(version)}>Editar versión</Button></div>}
              </Panel>
            );
          })}
        </div>
        {canManage && <p className="text-xs text-gray-500">Los cambios se guardan en la base de datos al pulsar «Guardar Roadmap».</p>}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{canManage ? "Buzón de propuestas" : "Mis propuestas"}</h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {canManage ? "Revisa las ideas enviadas por el personal y actualiza su estado." : "Consulta el estado de las ideas que has enviado."}
            </p>
          </div>
          <Badge tone="blue">{proposals.length} {proposals.length === 1 ? "propuesta" : "propuestas"}</Badge>
        </div>

        {proposals.length === 0 ? (
          <Panel><EmptyState icon={Lightbulb} title={canManage ? "Todavía no hay propuestas" : "Aún no has enviado propuestas"} description={canManage ? "Cuando el personal comparta ideas, aparecerán aquí." : "Comparte una idea para ayudar a mejorar Fleeca Security."} /></Panel>
        ) : (
          <div className="space-y-3">
            {proposals.map((proposal) => (
              <Panel key={proposal.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold">{proposal.title}</h3>
                      <Badge tone={statusTone[proposal.status]}>{label(PROPOSAL_STATUS, proposal.status)}</Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-gray-500">{label(PROPOSAL_CATEGORIES, proposal.category)} · {proposal.employeeName} · {proposal.rankName}</p>
                  </div>
                  <span className="text-[10px] text-gray-400">{fmtDateTime(proposal.createdAt)}</span>
                </div>
                <p className="mt-3 whitespace-pre-line text-sm leading-6 text-gray-600 dark:text-gray-300">{proposal.description}</p>
                {proposal.reviewNote && (
                  <div className="mt-3 rounded-xl bg-[#f5f8f6] p-3 text-xs text-gray-600 dark:bg-[#202e24] dark:text-gray-300">
                    <b>Nota de revisión:</b> {proposal.reviewNote}
                  </div>
                )}
                {canManage && (
                  <div className="mt-4 grid gap-3 border-t border-[#edf0ee] pt-4 dark:border-[#2b3b30] md:grid-cols-[1fr_1.5fr_auto] md:items-end">
                    <Select label="Estado" value={statusDrafts[proposal.id] ?? proposal.status} onChange={(e) => setStatusDrafts((s) => ({ ...s, [proposal.id]: e.target.value as ProposalStatus }))}>
                      {Object.entries(PROPOSAL_STATUS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                    </Select>
                    <Input label="Nota para el empleado" value={notes[proposal.id] ?? proposal.reviewNote ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [proposal.id]: e.target.value }))} placeholder="Opcional" />
                    <Button size="sm" loading={pending} onClick={() => review(proposal)}>Guardar revisión</Button>
                  </div>
                )}
                {proposal.reviewerName && proposal.reviewedAt && <p className="mt-3 text-[10px] text-gray-400">Última revisión: {proposal.reviewerName} · {fmtDateTime(proposal.reviewedAt)}</p>}
              </Panel>
            ))}
          </div>
        )}
      </section>

      <Panel className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#eaf5ee] text-[#087c45] dark:bg-[#1d3928] dark:text-[#79d99e]"><Lightbulb size={19} /></div>
          <div>
            <h3 className="text-sm font-bold">¿Tienes una idea para Fleeca?</h3>
            <p className="mt-1 text-xs text-gray-500">Toda propuesta será revisada por el personal autorizado.</p>
          </div>
        </div>
        {canSubmit ? <Button onClick={() => setFormOpen(true)}><Send size={14} /> Enviar propuesta</Button> : <p className="text-xs text-gray-500">Tu cuenta debe estar vinculada a una ficha de empleado.</p>}
      </Panel>

      <Modal open={editorOpen} onClose={() => setEditorOpen(false)} title={editingKey ? "Editar versión" : "Añadir versión"} description="Administra el contenido que verá todo el personal en el Roadmap.">
        {draft && <form onSubmit={saveVersionDraft} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Versión (X.Y.Z)" value={draft.version} onChange={(e) => setDraft({ ...draft, version: e.target.value })} required placeholder="2.6.0" />
            <Select label="Estado" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
              {["Planificada", "En desarrollo", "En pruebas", "Completada", "Pausada"].map((status) => <option key={status} value={status}>{status}</option>)}
            </Select>
          </div>
          <Input label="Título" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required maxLength={100} />
          <TextArea label="Descripción" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} maxLength={500} />
          <Select label="Icono" value={draft.icon} onChange={(e) => setDraft({ ...draft, icon: e.target.value })}>
            {Object.keys(ROADMAP_ICONS).map((icon) => <option key={icon} value={icon}>{icon}</option>)}
          </Select>
          <TextArea label="Elementos (uno por línea)" value={draft.itemsText} onChange={(e) => setDraft({ ...draft, itemsText: e.target.value })} rows={7} placeholder="Una función o mejora por línea" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.current} onChange={(e) => setDraft({ ...draft, current: e.target.checked })} /> Versión actual</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.featured} onChange={(e) => setDraft({ ...draft, featured: e.target.checked })} /> Destacar versión</label>
          <div className="flex flex-wrap justify-between gap-2 pt-2">
            {editingKey && <Button variant="danger" onClick={() => { setRoadmapVersions((items) => items.filter((item) => item.version !== editingKey)); setEditorOpen(false); }}>Eliminar versión</Button>}
            <div className="ml-auto flex gap-2"><Button variant="ghost" onClick={() => setEditorOpen(false)}>Cancelar</Button><Button type="submit">Aplicar cambios</Button></div>
          </div>
        </form>}
      </Modal>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Enviar una propuesta" description="Describe tu idea con claridad. La Cúpula podrá revisarla y actualizar su estado.">
        <form onSubmit={submit} className="space-y-4">
          <Input label="Nombre de la propuesta" value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={100} required placeholder="Ej. Sistema de evaluaciones" />
          <Select label="Categoría" value={category} onChange={(e) => setCategory(e.target.value as ProposalCategory)}>
            {Object.entries(PROPOSAL_CATEGORIES).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </Select>
          <TextArea label="Descripción" value={description} onChange={(e) => setDescription(e.target.value)} minLength={10} maxLength={3000} required placeholder="¿Qué debería hacer? ¿Cómo ayudaría al personal o a Fleeca?" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button type="submit" loading={pending}><Send size={14} /> Enviar propuesta</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
