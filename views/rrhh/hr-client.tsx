"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCopy, ClipboardList, ExternalLink, FileQuestion, Plus, Search, Trash2, UserPlus, Users, Eye, Pencil, Check, Sparkles } from "lucide-react";
import { CANDIDATE_STATUS, label } from "@/lib/constants";
import { fmtDate, fmtDateTime, toLocalInput, todayISO } from "@/lib/format";
import { api, FormActions, Modal, useAction, useFeedback } from "@/views/components/fleeca/feedback";
import { EmployeeFormModal, emptyEmployee, type RankOption } from "@/views/components/fleeca/employee-form";
import { Badge, Button, EmptyState, IconButton, InfoItem, Input, PageHeader, Panel, Select, StatCard, Table, TextArea, cx } from "@/views/components/fleeca/ui";

type Candidate = {
  id: string; fullName: string; discordUsername: string; phone: string | null; age: number | null; experience: string | null; availability: string | null; motivation: string;
  status: string; source: string; interviewDate: string | null; interviewerName: string | null; interviewAnswers: { question: string; answer: string }[] | null;
  interviewNotes: string | null; score: number | null; employeeId: string | null; createdAt: string; updatedAt: string;
};
type Question = { id: number; question: string; category: string; active: boolean };
type Tab = "candidatos" | "preguntas" | "plantillas";

export function HrClient(props: {
  candidates: Candidate[]; questions: Question[]; ranks: RankOption[]; assignableRankIds: number[]; canCreateEmployee: boolean; applicationsOpen: boolean; interviewerName: string;
}) {
  const [tab, setTab] = useState<Tab>("candidatos");
  return (
    <div className="space-y-5">
      <PageHeader
        title="Recursos Humanos"
        description="Solicitudes de ingreso, entrevistas, candidatos y plantillas de alta."
        action={
          <Link href="/postulacion" target="_blank">
            <Button variant="ghost"><ExternalLink size={14} /> Formulario público de ingreso</Button>
          </Link>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Candidatos" value={props.candidates.length} detail="Registrados" icon={Users} />
        <StatCard title="Nuevos" value={props.candidates.filter((c) => c.status === "nuevo").length} detail="Sin revisar" icon={UserPlus} tone="blue" />
        <StatCard title="En entrevista" value={props.candidates.filter((c) => c.status === "entrevista").length} detail="En proceso" icon={ClipboardList} tone="amber" />
        <StatCard title="Contratados" value={props.candidates.filter((c) => c.status === "contratado").length} detail="Con ficha de empleado" icon={Check} />
      </div>
      {!props.applicationsOpen && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
          El formulario público de ingreso está cerrado. Puede abrirse desde Configuración.
        </p>
      )}
      <div className="flex w-fit gap-1 rounded-xl border border-[#e7ece8] bg-white p-1 dark:border-[#35473a] dark:bg-[#17231b]">
        {([["candidatos", "Candidatos"], ["preguntas", "Preguntas de entrevista"], ["plantillas", "Plantillas"]] as const).map(([k, v]) => (
          <button key={k} onClick={() => setTab(k)} className={cx("rounded-lg px-4 py-2 text-xs font-semibold", tab === k ? "bg-[#087c45] text-white" : "text-gray-500 hover:bg-gray-50 dark:hover:bg-[#243329]")}>{v}</button>
        ))}
      </div>
      {tab === "candidatos" && <Candidates {...props} />}
      {tab === "preguntas" && <Questions questions={props.questions} />}
      {tab === "plantillas" && <Templates />}
    </div>
  );
}

function Candidates({ candidates, questions, ranks, assignableRankIds, canCreateEmployee, interviewerName }: Parameters<typeof HrClient>[0]) {
  const router = useRouter();
  const { confirm } = useFeedback();
  const { run, pending } = useAction();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<Candidate | null>(null);
  const [hire, setHire] = useState<Candidate | null>(null);
  const list = useMemo(() => candidates.filter((c) => `${c.fullName} ${c.discordUsername}`.toLowerCase().includes(query.toLowerCase()) && (!status || c.status === status)), [candidates, query, status]);

  const remove = async (c: Candidate) => {
    if (!(await confirm({ title: "Eliminar candidatura", message: `Se eliminará la candidatura de ${c.fullName} y su ficha de entrevista.`, confirmLabel: "Eliminar", danger: true }))) return;
    const r = await run(() => api(`/api/rrhh/candidatos/${c.id}`, { method: "DELETE" }), "Candidatura eliminada.");
    if (r) router.refresh();
  };

  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h3 className="text-sm font-bold">Solicitudes de ingreso y candidatos</h3>
          <p className="mt-1 text-xs text-gray-500">Recibidas desde el formulario público o registradas por RRHH.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar..." aria-label="Buscar candidato" className="h-9 w-44 rounded-lg border border-[#e7ece8] bg-transparent pl-8 pr-3 text-xs outline-none focus:border-[#087c45] dark:border-[#35473a]" />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filtrar estado" className="h-9 rounded-lg border border-[#e7ece8] bg-white px-2 text-xs dark:border-[#35473a] dark:bg-[#17231b]">
            <option value="">Todos los estados</option>
            {Object.entries(CANDIDATE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <Button onClick={() => setCreating(true)}><Plus size={14} /> Registrar candidato</Button>
        </div>
      </div>
      {candidates.length === 0 ? (
        <EmptyState icon={UserPlus} title="No hay candidatos" description="Las solicitudes del formulario público aparecerán aquí." />
      ) : (
        <Table head={["Candidato", "Origen", "Recibida", "Entrevista", "Puntuación", "Estado", "Acciones"]} minWidth={860}>
          {list.map((c) => (
            <tr key={c.id} className="hover:bg-[#fbfdfb] dark:hover:bg-[#1d2b21]">
              <td className="px-5 py-3"><b className="block text-xs">{c.fullName}</b><small className="text-[10px] text-gray-500">@{c.discordUsername}{c.age ? ` · ${c.age} años` : ""}</small></td>
              <td className="px-4 py-3 text-xs text-gray-500">{c.source === "formulario" ? "Formulario" : "Interno"}</td>
              <td className="px-4 py-3 text-xs text-gray-500">{fmtDate(c.createdAt)}</td>
              <td className="px-4 py-3 text-xs text-gray-500">{c.interviewDate ? fmtDateTime(c.interviewDate) : "—"}</td>
              <td className="px-4 py-3 text-xs">{c.score != null ? `${c.score}/10` : "—"}</td>
              <td className="px-4 py-3"><Badge status={c.status}>{label(CANDIDATE_STATUS, c.status)}</Badge></td>
              <td className="px-4 py-3">
                <div className="flex gap-1">
                  <IconButton title="Abrir ficha de entrevista" onClick={() => setOpen(c)}><Eye size={15} /></IconButton>
                  {c.employeeId ? (
                    <Link href={`/personal/${c.employeeId}`}><IconButton title="Ver ficha de empleado"><Users size={15} /></IconButton></Link>
                  ) : canCreateEmployee && c.status !== "rechazado" ? (
                    <IconButton title="Contratar (crear ficha de empleado)" onClick={() => setHire(c)}><UserPlus size={15} /></IconButton>
                  ) : null}
                  <IconButton title="Eliminar" tone="danger" disabled={pending} onClick={() => remove(c)}><Trash2 size={15} /></IconButton>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {creating && <CandidateForm onClose={() => setCreating(false)} />}
      {open && <InterviewModal candidate={open} questions={questions.filter((q) => q.active)} interviewerName={interviewerName} onClose={() => setOpen(null)} onHire={canCreateEmployee && !open.employeeId ? () => { setHire(open); setOpen(null); } : undefined} />}
      {hire && (
        <EmployeeFormModal
          open
          title={`Contratar a ${hire.fullName}`}
          onClose={() => setHire(null)}
          initial={{ ...emptyEmployee(), fullName: hire.fullName, discordUsername: hire.discordUsername, phone: hire.phone ?? "", joinedAt: todayISO(), rankId: ranks.find((r) => r.name === "En Prácticas" && assignableRankIds.includes(r.id))?.id ?? "", candidateId: hire.id }}
          ranks={ranks}
          assignableRankIds={assignableRankIds}
          canEditInfo
          canChangeRank
          canChangeStatus
        />
      )}
    </Panel>
  );
}

function CandidateForm({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [f, setF] = useState({ fullName: "", discordUsername: "", phone: "", age: "", experience: "", availability: "", motivation: "" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await run(() => api("/api/rrhh/candidatos", { body: { ...f, discordUsername: f.discordUsername.trim().toLowerCase(), age: f.age ? Number(f.age) : null } }), "Candidato registrado.");
    if (r) { onClose(); router.refresh(); }
  };
  return (
    <Modal open onClose={onClose} title="Registrar candidato" size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Nombre completo (IC)" required maxLength={80} value={f.fullName} onChange={set("fullName")} />
          <Input label="Usuario de Discord" required value={f.discordUsername} onChange={set("discordUsername")} />
          <Input label="Teléfono IC" maxLength={30} value={f.phone} onChange={set("phone")} />
          <Input label="Edad" type="number" min={16} max={99} value={f.age} onChange={set("age")} />
        </div>
        <TextArea label="Experiencia previa" maxLength={2000} value={f.experience} onChange={set("experience")} rows={2} />
        <Input label="Disponibilidad" maxLength={500} value={f.availability} onChange={set("availability")} />
        <TextArea label="Motivación" required maxLength={3000} value={f.motivation} onChange={set("motivation")} rows={3} />
        <FormActions onCancel={onClose} loading={pending} />
      </form>
    </Modal>
  );
}

function InterviewModal({ candidate: c, questions, interviewerName, onClose, onHire }: { candidate: Candidate; questions: Question[]; interviewerName: string; onClose: () => void; onHire?: () => void }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const initialAnswers = c.interviewAnswers?.length ? c.interviewAnswers : questions.map((q) => ({ question: q.question, answer: "" }));
  const [answers, setAnswers] = useState(initialAnswers);
  const [status, setStatus] = useState(c.status);
  const [interviewDate, setInterviewDate] = useState(c.interviewDate ? toLocalInput(c.interviewDate) : "");
  const [interviewer, setInterviewer] = useState(c.interviewerName ?? interviewerName);
  const [notes, setNotes] = useState(c.interviewNotes ?? "");
  const [score, setScore] = useState(c.score != null ? String(c.score) : "");
  const [extra, setExtra] = useState("");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const body = {
      status,
      interviewDate: interviewDate ? new Date(interviewDate).toISOString() : null,
      interviewerName: interviewer,
      interviewNotes: notes,
      score: score === "" ? null : Number(score),
      interviewAnswers: answers.filter((a) => a.question.trim()),
    };
    const r = await run(() => api(`/api/rrhh/candidatos/${c.id}`, { method: "PATCH", body }), "Ficha de entrevista guardada.");
    if (r) { onClose(); router.refresh(); }
  };

  return (
    <Modal open onClose={onClose} title={c.fullName} description={`@${c.discordUsername} · ${c.source === "formulario" ? "Formulario público" : "Registro interno"} · ${fmtDateTime(c.createdAt)}`} size="xl">
      <form onSubmit={save} className="space-y-5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <InfoItem label="Teléfono IC">{c.phone || "—"}</InfoItem>
          <InfoItem label="Edad">{c.age ?? "—"}</InfoItem>
          <InfoItem label="Disponibilidad">{c.availability || "—"}</InfoItem>
          <InfoItem label="Estado actual">{label(CANDIDATE_STATUS, c.status)}</InfoItem>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div><p className="mb-1 text-xs font-semibold">Motivación</p><p className="whitespace-pre-line rounded-xl bg-[#f8faf8] p-3 text-xs leading-6 dark:bg-[#202e24]">{c.motivation}</p></div>
          <div><p className="mb-1 text-xs font-semibold">Experiencia</p><p className="whitespace-pre-line rounded-xl bg-[#f8faf8] p-3 text-xs leading-6 dark:bg-[#202e24]">{c.experience || "—"}</p></div>
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          <Select label="Estado" value={status} onChange={(e) => setStatus(e.target.value)}>
            {Object.entries(CANDIDATE_STATUS).map(([k, v]) => <option key={k} value={k} disabled={k === "contratado" && !c.employeeId}>{v}</option>)}
          </Select>
          <Input label="Fecha de entrevista" type="datetime-local" value={interviewDate} onChange={(e) => setInterviewDate(e.target.value)} />
          <Input label="Entrevistador" maxLength={80} value={interviewer} onChange={(e) => setInterviewer(e.target.value)} />
          <Input label="Puntuación (0-10)" type="number" min={0} max={10} value={score} onChange={(e) => setScore(e.target.value)} />
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold">Preguntas y respuestas</p>
          {answers.length === 0 && <p className="mb-2 text-xs text-gray-400">No hay preguntas configuradas. Añádelas en la pestaña «Preguntas de entrevista» o agrega una aquí.</p>}
          <div className="space-y-3">
            {answers.map((a, i) => (
              <div key={i} className="rounded-xl border border-[#edf0ee] p-3 dark:border-[#35473a]">
                <div className="flex items-start gap-2">
                  <p className="flex-1 text-xs font-semibold">{i + 1}. {a.question}</p>
                  <IconButton title="Quitar pregunta" tone="danger" onClick={() => setAnswers(answers.filter((_, j) => j !== i))}><Trash2 size={13} /></IconButton>
                </div>
                <textarea aria-label={`Respuesta ${i + 1}`} value={a.answer} maxLength={3000} rows={2} onChange={(e) => setAnswers(answers.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)))} className="mt-2 w-full rounded-lg border border-[#e3eae5] bg-white px-3 py-2 text-xs outline-none focus:border-[#087c45] dark:border-[#35473a] dark:bg-[#101a14]" placeholder="Respuesta del candidato" />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="Añadir otra pregunta a esta entrevista" className="h-9 flex-1 rounded-lg border border-[#e3eae5] bg-transparent px-3 text-xs dark:border-[#35473a]" />
            <Button variant="ghost" size="sm" disabled={!extra.trim()} onClick={() => { setAnswers([...answers, { question: extra.trim(), answer: "" }]); setExtra(""); }}><Plus size={13} /> Añadir</Button>
          </div>
        </div>
        <TextArea label="Valoración / notas del entrevistador" maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
        <div className="flex flex-wrap justify-between gap-2 border-t border-[#edf0ee] pt-4 dark:border-[#2b3b30]">
          {onHire ? <Button variant="subtle" onClick={onHire}><UserPlus size={14} /> Contratar</Button> : <span />}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit" loading={pending}>Guardar ficha</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function Questions({ questions }: { questions: Question[] }) {
  const router = useRouter();
  const { confirm } = useFeedback();
  const { run, pending } = useAction();
  const [question, setQuestion] = useState("");
  const [category, setCategory] = useState("General");
  const [editing, setEditing] = useState<Question | null>(null);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const r = await run(() => api("/api/rrhh/preguntas", { body: { question, category } }), "Pregunta añadida.");
    if (r) { setQuestion(""); router.refresh(); }
  };
  const loadPreset = async () => {
    const r = await run(() => api<{ added: number }>("/api/rrhh/preguntas", { body: { preset: true } }));
    if (r) {
      await run(async () => r, r.added ? `Se añadieron ${r.added} preguntas sugeridas.` : "Las preguntas sugeridas ya estaban cargadas.");
      router.refresh();
    }
  };
  const patch = async (q: Question, body: Record<string, unknown>, msg: string) => {
    const r = await run(() => api(`/api/rrhh/preguntas/${q.id}`, { method: "PATCH", body }), msg);
    if (r) router.refresh();
    return r;
  };
  const remove = async (q: Question) => {
    if (!(await confirm({ title: "Eliminar pregunta", message: "Las entrevistas ya guardadas conservan su copia de la pregunta.", confirmLabel: "Eliminar", danger: true }))) return;
    const r = await run(() => api(`/api/rrhh/preguntas/${q.id}`, { method: "DELETE" }), "Pregunta eliminada.");
    if (r) router.refresh();
  };

  return (
    <Panel className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold">Preguntas de entrevista</h3>
          <p className="mt-1 text-xs text-gray-500">Las preguntas activas se precargan en cada nueva ficha de entrevista.</p>
        </div>
        <Button variant="ghost" loading={pending} onClick={loadPreset}><Sparkles size={14} /> Cargar preguntas sugeridas</Button>
      </div>
      <form onSubmit={add} className="mb-5 grid gap-3 md:grid-cols-[1fr_180px_auto] md:items-end">
        <Input label="Nueva pregunta" required maxLength={500} value={question} onChange={(e) => setQuestion(e.target.value)} />
        <Input label="Categoría" required maxLength={60} value={category} onChange={(e) => setCategory(e.target.value)} />
        <Button type="submit" loading={pending}><Plus size={14} /> Añadir</Button>
      </form>
      {questions.length === 0 ? (
        <EmptyState icon={FileQuestion} title="No hay preguntas configuradas" description="Añade preguntas propias o carga la batería sugerida." />
      ) : (
        <div className="space-y-2">
          {questions.map((q, i) => (
            <div key={q.id} className={cx("flex items-center gap-3 rounded-xl bg-[#f8faf8] p-3 dark:bg-[#202e24]", !q.active && "opacity-60")}>
              <span className="text-xs font-bold text-gray-400">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold">{q.question}</p>
                <p className="text-[10px] text-gray-500">{q.category}{q.active ? "" : " · Inactiva"}</p>
              </div>
              <label className="flex items-center gap-1.5 text-[11px] text-gray-500">
                <input type="checkbox" className="accent-[#087c45]" checked={q.active} disabled={pending} onChange={(e) => patch(q, { active: e.target.checked }, e.target.checked ? "Pregunta activada." : "Pregunta desactivada.")} /> Activa
              </label>
              <IconButton title="Editar" onClick={() => setEditing(q)}><Pencil size={14} /></IconButton>
              <IconButton title="Eliminar" tone="danger" disabled={pending} onClick={() => remove(q)}><Trash2 size={14} /></IconButton>
            </div>
          ))}
        </div>
      )}
      {editing && <EditQuestion q={editing} onClose={() => setEditing(null)} onSave={async (body) => (await patch(editing, body, "Pregunta actualizada.")) && setEditing(null)} loading={pending} />}
    </Panel>
  );
}

function EditQuestion({ q, onClose, onSave, loading }: { q: Question; onClose: () => void; onSave: (b: { question: string; category: string }) => void; loading: boolean }) {
  const [question, setQuestion] = useState(q.question);
  const [category, setCategory] = useState(q.category);
  return (
    <Modal open onClose={onClose} title="Editar pregunta" size="sm">
      <form onSubmit={(e) => { e.preventDefault(); onSave({ question, category }); }} className="space-y-4">
        <TextArea label="Pregunta" required maxLength={500} value={question} onChange={(e) => setQuestion(e.target.value)} rows={3} />
        <Input label="Categoría" required maxLength={60} value={category} onChange={(e) => setCategory(e.target.value)} />
        <FormActions onCancel={onClose} loading={loading} />
      </form>
    </Modal>
  );
}

const TEMPLATES: { title: string; description: string; text: string }[] = [
  {
    title: "Plantilla de alta",
    description: "Para anunciar una incorporación en Discord. Desde la ficha de cada empleado se genera ya rellenada.",
    text: "**ALTA DE PERSONAL — FLEECA SECURITY**\nNombre: \nDiscord: @\nRango: En Prácticas\nPlaca: \nTeléfono IC: \nFecha de ingreso: \nEntrevistado por: ",
  },
  {
    title: "Formulario de registro",
    description: "Datos que debe aportar un aspirante si no usa el formulario web.",
    text: "**SOLICITUD DE INGRESO — FLEECA SECURITY**\nNombre y apellidos (IC): \nUsuario de Discord: \nEdad (IC): \nTeléfono IC: \nExperiencia previa: \nDisponibilidad horaria: \n¿Por qué quieres formar parte de Fleeca Security?: ",
  },
  {
    title: "Citación a entrevista",
    description: "Mensaje para convocar a un candidato.",
    text: "Hola @usuario, tu solicitud de ingreso en **Fleeca Security** ha sido revisada. Te citamos a una entrevista el día __/__ a las __:__ en la sede. Por favor, confirma tu asistencia por este medio.",
  },
];

function Templates() {
  const { toast } = useFeedback();
  return (
    <div className="grid gap-4 xl:grid-cols-3">
      {TEMPLATES.map((t) => (
        <Panel key={t.title} className="flex flex-col p-5">
          <h3 className="text-sm font-bold">{t.title}</h3>
          <p className="mt-1 text-xs text-gray-500">{t.description}</p>
          <pre className="mt-4 flex-1 whitespace-pre-wrap rounded-xl bg-[#f8faf8] p-3 font-mono text-[11px] leading-5 dark:bg-[#202e24]">{t.text}</pre>
          <Button className="mt-4" variant="ghost" onClick={async () => { await navigator.clipboard.writeText(t.text); toast("Plantilla copiada."); }}><ClipboardCopy size={14} /> Copiar</Button>
        </Panel>
      ))}
    </div>
  );
}
