"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock3, Eye, Pencil, Plus, Search, ShieldAlert, Trash2, AlertTriangle } from "lucide-react";
import { DISCIPLINE_STATUS, DISCIPLINE_TYPES, label } from "@/lib/constants";
import { fmtDate, fmtDateTime, todayISO } from "@/lib/format";
import { api, FormActions, Modal, useAction, useFeedback } from "@/views/components/fleeca/feedback";
import { Badge, Button, EmptyState, IconButton, InfoItem, Input, PageHeader, Panel, Select, StatCard, Table, TextArea } from "@/views/components/fleeca/ui";

type Rec = {
  id: string; employeeId: string | null; employeeName: string; type: string; title: string; description: string; measure: string | null; observations: string | null;
  status: string; incidentDate: string; responsibleName: string; createdAt: string; updatedAt: string; editable: boolean;
};
type EmpOpt = { id: string; fullName: string; rankName: string };

export function DisciplineClient({ records, employees, canManage }: { records: Rec[]; employees: EmpOpt[]; canManage: boolean }) {
  const router = useRouter();
  const { confirm } = useFeedback();
  const { run, pending } = useAction();
  const [form, setForm] = useState<Rec | "new" | null>(null);
  const [detail, setDetail] = useState<Rec | null>(null);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const list = useMemo(
    () => records.filter((r) => `${r.employeeName} ${r.title} ${r.description} ${r.responsibleName}`.toLowerCase().includes(query.toLowerCase()) && (!type || r.type === type) && (!status || r.status === status)),
    [records, query, type, status],
  );

  const remove = async (r: Rec) => {
    if (!(await confirm({ title: "Eliminar registro", message: `Se eliminará «${r.title}» del historial de ${r.employeeName}. Quedará constancia en la auditoría.`, confirmLabel: "Eliminar", danger: true }))) return;
    const ok = await run(() => api(`/api/disciplina/${r.id}`, { method: "DELETE" }), "Registro eliminado.");
    if (ok) router.refresh();
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Disciplina" description="Novedades, antecedentes internos y medidas disciplinarias." action={canManage && <Button onClick={() => setForm("new")}><Plus size={16} /> Registrar novedad</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Registros" value={records.length} detail="Historial disciplinario" icon={ShieldAlert} />
        <StatCard title="Abiertas" value={records.filter((r) => r.status === "abierta").length} detail="Sin resolver" icon={AlertTriangle} tone="amber" />
        <StatCard title="En revisión" value={records.filter((r) => r.status === "en_revision").length} detail="Pendientes de resolución" icon={Clock3} tone="blue" />
        <StatCard title="Cerradas" value={records.filter((r) => r.status === "cerrada").length} detail="Casos finalizados" icon={CheckCircle2} tone="gray" />
      </div>
      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h3 className="text-sm font-bold">Registro disciplinario</h3>
            <p className="mt-1 text-xs text-gray-500">{list.length} registros</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar empleado o motivo..." aria-label="Buscar" className="h-9 w-52 rounded-lg border border-[#e7ece8] bg-transparent pl-8 pr-3 text-xs outline-none focus:border-[#087c45] dark:border-[#35473a]" />
            </div>
            <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Tipo" className="h-9 rounded-lg border border-[#e7ece8] bg-white px-2 text-xs dark:border-[#35473a] dark:bg-[#17231b]">
              <option value="">Todos los tipos</option>
              {Object.entries(DISCIPLINE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Estado" className="h-9 rounded-lg border border-[#e7ece8] bg-white px-2 text-xs dark:border-[#35473a] dark:bg-[#17231b]">
              <option value="">Todos los estados</option>
              {Object.entries(DISCIPLINE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>
        {records.length === 0 ? (
          <EmptyState icon={ShieldAlert} title="No hay registros disciplinarios" />
        ) : (
          <Table head={["Empleado", "Novedad", "Tipo", "Fecha", "Responsable", "Estado", "Acciones"]} minWidth={900}>
            {list.map((r) => (
              <tr key={r.id}>
                <td className="px-5 py-3 text-xs font-semibold">{r.employeeId ? <Link href={`/personal/${r.employeeId}`} className="hover:underline">{r.employeeName}</Link> : <span>{r.employeeName} <small className="text-gray-400">(ficha eliminada)</small></span>}</td>
                <td className="max-w-56 px-4 py-3 text-xs"><span className="line-clamp-2">{r.title}</span></td>
                <td className="px-4 py-3"><Badge status={r.type}>{label(DISCIPLINE_TYPES, r.type)}</Badge></td>
                <td className="px-4 py-3 text-xs text-gray-500">{fmtDate(r.incidentDate)}</td>
                <td className="px-4 py-3 text-xs text-gray-500">{r.responsibleName}</td>
                <td className="px-4 py-3"><Badge status={r.status}>{label(DISCIPLINE_STATUS, r.status)}</Badge></td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <IconButton title="Ver detalle" onClick={() => setDetail(r)}><Eye size={15} /></IconButton>
                    {r.editable && <IconButton title="Editar" onClick={() => setForm(r)}><Pencil size={15} /></IconButton>}
                    {r.editable && <IconButton title="Eliminar" tone="danger" onClick={() => remove(r)} disabled={pending}><Trash2 size={15} /></IconButton>}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      {form && <RecordForm rec={form === "new" ? null : form} employees={employees} onClose={() => setForm(null)} />}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.title ?? ""} description={detail ? `${detail.employeeName} · ${label(DISCIPLINE_TYPES, detail.type)}` : undefined} size="lg">
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <InfoItem label="Fecha">{fmtDate(detail.incidentDate)}</InfoItem>
              <InfoItem label="Estado">{label(DISCIPLINE_STATUS, detail.status)}</InfoItem>
              <InfoItem label="Responsable">{detail.responsibleName}</InfoItem>
              <InfoItem label="Registrado">{fmtDateTime(detail.createdAt)}</InfoItem>
            </div>
            <div><p className="mb-1 text-xs font-semibold">Descripción</p><p className="whitespace-pre-line rounded-xl bg-[#f8faf8] p-3 text-xs leading-6 dark:bg-[#202e24]">{detail.description}</p></div>
            {detail.measure && <div><p className="mb-1 text-xs font-semibold">Medida aplicada</p><p className="rounded-xl bg-[#f8faf8] p-3 text-xs dark:bg-[#202e24]">{detail.measure}</p></div>}
            {detail.observations && <div><p className="mb-1 text-xs font-semibold">Observaciones</p><p className="whitespace-pre-line rounded-xl bg-[#f8faf8] p-3 text-xs leading-6 dark:bg-[#202e24]">{detail.observations}</p></div>}
            {detail.employeeId && <Link href={`/personal/${detail.employeeId}`} className="inline-block text-xs font-semibold text-[#087c45] hover:underline">Ver historial completo del empleado →</Link>}
          </div>
        )}
      </Modal>
    </div>
  );
}

function RecordForm({ rec, employees, onClose }: { rec: Rec | null; employees: EmpOpt[]; onClose: () => void }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [f, setF] = useState({
    employeeId: rec?.employeeId ?? "",
    type: rec?.type ?? "observacion",
    title: rec?.title ?? "",
    description: rec?.description ?? "",
    measure: rec?.measure ?? "",
    observations: rec?.observations ?? "",
    status: rec?.status ?? "abierta",
    incidentDate: rec?.incidentDate ?? todayISO(),
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const editBody = { type: f.type, title: f.title, description: f.description, measure: f.measure, observations: f.observations, status: f.status, incidentDate: f.incidentDate };
    const r = await run(() => (rec ? api(`/api/disciplina/${rec.id}`, { method: "PATCH", body: editBody }) : api("/api/disciplina", { body: f })), rec ? "Registro actualizado." : "Novedad registrada.");
    if (r) {
      onClose();
      router.refresh();
    }
  };
  return (
    <Modal open onClose={onClose} title={rec ? "Editar registro" : "Registrar novedad"} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          {rec ? (
            <Input label="Empleado" value={rec.employeeName} disabled />
          ) : (
            <Select label="Empleado" required value={f.employeeId} onChange={set("employeeId")} hint="Solo rangos inferiores">
              <option value="">Seleccionar empleado</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName} · {e.rankName}</option>)}
            </Select>
          )}
          <Select label="Tipo" value={f.type} onChange={set("type")}>
            {Object.entries(DISCIPLINE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Input className="md:col-span-2" label="Título / motivo" required maxLength={120} value={f.title} onChange={set("title")} />
          <Input label="Fecha de los hechos" type="date" required value={f.incidentDate} onChange={set("incidentDate")} />
          <Select label="Estado" value={f.status} onChange={set("status")}>
            {Object.entries(DISCIPLINE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </div>
        <TextArea label="Descripción de los hechos" required maxLength={4000} value={f.description} onChange={set("description")} rows={4} />
        <Input label="Medida aplicada" maxLength={500} value={f.measure} onChange={set("measure")} placeholder="Ej. Amonestación verbal, suspensión 3 días..." />
        <TextArea label="Observaciones" maxLength={4000} value={f.observations} onChange={set("observations")} rows={2} />
        <FormActions onCancel={onClose} loading={pending} />
      </form>
    </Modal>
  );
}
