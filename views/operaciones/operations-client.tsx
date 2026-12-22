"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Activity, CheckCircle2, ClipboardList, Clock3, Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { OPERATION_STATUS, OPERATION_TYPES, label } from "@/lib/constants";
import { fmtDateTime, toLocalInput } from "@/lib/format";
import { api, FormActions, Modal, useAction, useFeedback } from "@/views/components/fleeca/feedback";
import { Badge, Button, EmptyState, IconButton, InfoItem, Input, PageHeader, Panel, Select, StatCard, Table, TextArea } from "@/views/components/fleeca/ui";

type Op = {
  id: string; title: string; type: string; description: string | null; location: string | null; status: string; scheduledAt: string;
  responsibleId: string | null; responsibleName: string | null; vehicleId: string | null; vehicleLabel: string | null; participants: { id: string; fullName: string }[];
};
type EmpOpt = { id: string; fullName: string; rankName: string; status: string };
type VehOpt = { id: string; model: string; plate: string; status: string };

export function OperationsClient({ operations, employees, vehicles, canManage }: { operations: Op[]; employees: EmpOpt[]; vehicles: VehOpt[]; canManage: boolean }) {
  const router = useRouter();
  const { confirm } = useFeedback();
  const { run, pending } = useAction();
  const [form, setForm] = useState<Op | "new" | null>(null);
  const [detail, setDetail] = useState<Op | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");

  const list = useMemo(
    () => operations.filter((o) => `${o.title} ${o.type} ${o.location ?? ""} ${o.responsibleName ?? ""}`.toLowerCase().includes(query.toLowerCase()) && (!status || o.status === status)),
    [operations, query, status],
  );

  const setOpStatus = async (o: Op, s: string) => {
    const r = await run(() => api(`/api/operaciones/${o.id}`, { method: "PATCH", body: { status: s } }), "Estado actualizado.");
    if (r) router.refresh();
  };
  const remove = async (o: Op) => {
    if (!(await confirm({ title: "Eliminar operación", message: `Se eliminará «${o.title}». Esta acción no se puede deshacer.`, confirmLabel: "Eliminar", danger: true }))) return;
    const r = await run(() => api(`/api/operaciones/${o.id}`, { method: "DELETE" }), "Operación eliminada.");
    if (r) router.refresh();
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Operaciones" description="Registro, asignación y seguimiento de las operaciones de Fleeca Security." action={canManage && <Button onClick={() => setForm("new")}><Plus size={16} /> Registrar operación</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total operaciones" value={operations.length} detail="Registradas" icon={ClipboardList} />
        <StatCard title="Programadas" value={operations.filter((o) => o.status === "programada").length} detail="Pendientes de inicio" icon={Clock3} tone="amber" />
        <StatCard title="En curso" value={operations.filter((o) => o.status === "en_curso").length} detail="Actualmente activas" icon={Activity} tone="blue" />
        <StatCard title="Completadas" value={operations.filter((o) => o.status === "completada").length} detail="Finalizadas" icon={CheckCircle2} />
      </div>
      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h3 className="text-sm font-bold">Registro de operaciones</h3>
            <p className="mt-1 text-xs text-gray-500">{list.length} resultados</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar..." aria-label="Buscar operación" className="h-9 w-48 rounded-lg border border-[#e7ece8] bg-transparent pl-8 pr-3 text-xs outline-none focus:border-[#087c45] dark:border-[#35473a]" />
            </div>
            <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filtrar por estado" className="h-9 rounded-lg border border-[#e7ece8] bg-white px-2 text-xs dark:border-[#35473a] dark:bg-[#17231b]">
              <option value="">Todos los estados</option>
              {Object.entries(OPERATION_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>
        {operations.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No hay operaciones registradas" description={canManage ? "Registra la primera operación con el botón superior." : undefined} />
        ) : (
          <Table head={["Operación", "Tipo", "Responsable", "Fecha", "Estado", "Acciones"]} minWidth={820}>
            {list.map((o) => (
              <tr key={o.id} className="hover:bg-[#fbfdfb] dark:hover:bg-[#1d2b21]">
                <td className="px-5 py-3">
                  <button onClick={() => setDetail(o)} className="text-left">
                    <b className="block text-xs hover:underline">{o.title}</b>
                    {o.location && <small className="text-[10px] text-gray-500">{o.location}</small>}
                  </button>
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">{o.type}</td>
                <td className="px-4 py-3 text-xs">{o.responsibleName ?? <span className="text-gray-400">Sin asignar</span>}</td>
                <td className="px-4 py-3 text-xs text-gray-500">{fmtDateTime(o.scheduledAt)}</td>
                <td className="px-4 py-3">
                  {canManage ? (
                    <select value={o.status} disabled={pending} onChange={(e) => setOpStatus(o, e.target.value)} aria-label="Cambiar estado" className="h-8 rounded-lg border border-[#e7ece8] bg-white px-2 text-[11px] dark:border-[#35473a] dark:bg-[#17231b]">
                      {Object.entries(OPERATION_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  ) : (
                    <Badge status={o.status}>{label(OPERATION_STATUS, o.status)}</Badge>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <IconButton title="Ver detalle" onClick={() => setDetail(o)}><Eye size={15} /></IconButton>
                    {canManage && <IconButton title="Editar" onClick={() => setForm(o)}><Pencil size={15} /></IconButton>}
                    {canManage && <IconButton title="Eliminar" tone="danger" onClick={() => remove(o)} disabled={pending}><Trash2 size={15} /></IconButton>}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      {form && <OperationForm op={form === "new" ? null : form} employees={employees} vehicles={vehicles} onClose={() => setForm(null)} />}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.title ?? ""} description={detail?.type} size="lg">
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <InfoItem label="Estado"><Badge status={detail.status}>{label(OPERATION_STATUS, detail.status)}</Badge></InfoItem>
              <InfoItem label="Fecha y hora">{fmtDateTime(detail.scheduledAt)}</InfoItem>
              <InfoItem label="Ubicación">{detail.location || "—"}</InfoItem>
              <InfoItem label="Responsable">{detail.responsibleName || "Sin asignar"}</InfoItem>
              <InfoItem label="Vehículo">{detail.vehicleLabel || "—"}</InfoItem>
              <InfoItem label="Participantes">{detail.participants.length}</InfoItem>
            </div>
            {detail.description && <p className="whitespace-pre-line rounded-xl bg-[#f8faf8] p-4 text-xs leading-6 dark:bg-[#202e24]">{detail.description}</p>}
            {detail.participants.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {detail.participants.map((p) => <Badge key={p.id} tone="green">{p.fullName}</Badge>)}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function OperationForm({ op, employees, vehicles, onClose }: { op: Op | null; employees: EmpOpt[]; vehicles: VehOpt[]; onClose: () => void }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [f, setF] = useState({
    title: op?.title ?? "",
    type: op?.type ?? OPERATION_TYPES[0],
    description: op?.description ?? "",
    location: op?.location ?? "",
    status: op?.status ?? "programada",
    scheduledAt: toLocalInput(op?.scheduledAt ?? new Date()),
    responsibleId: op?.responsibleId ?? "",
    vehicleId: op?.vehicleId ?? "",
  });
  const [participants, setParticipants] = useState<string[]>(op?.participants.map((p) => p.id) ?? []);
  const [pFilter, setPFilter] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = { ...f, scheduledAt: new Date(f.scheduledAt).toISOString(), participantIds: participants };
    const r = await run(() => (op ? api(`/api/operaciones/${op.id}`, { method: "PATCH", body }) : api("/api/operaciones", { body })), op ? "Operación actualizada." : "Operación registrada.");
    if (r) {
      onClose();
      router.refresh();
    }
  };

  return (
    <Modal open onClose={onClose} title={op ? "Editar operación" : "Registrar operación"} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Input className="md:col-span-2" label="Nombre de la operación" required maxLength={120} value={f.title} onChange={set("title")} placeholder="Ej. Escolta ejecutiva" />
          <Select label="Tipo" value={f.type} onChange={set("type")}>
            {[...new Set([...OPERATION_TYPES, f.type])].map((t) => <option key={t}>{t}</option>)}
          </Select>
          <Select label="Estado" value={f.status} onChange={set("status")}>
            {Object.entries(OPERATION_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Input label="Fecha y hora" type="datetime-local" required value={f.scheduledAt} onChange={set("scheduledAt")} />
          <Input label="Ubicación" maxLength={200} value={f.location} onChange={set("location")} />
          <Select label="Responsable" value={f.responsibleId} onChange={set("responsibleId")}>
            <option value="">Sin asignar</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName} · {e.rankName}</option>)}
          </Select>
          <Select label="Vehículo" value={f.vehicleId} onChange={set("vehicleId")}>
            <option value="">Ninguno</option>
            {vehicles.map((v) => <option key={v.id} value={v.id}>{v.model} ({v.plate})</option>)}
          </Select>
        </div>
        <TextArea label="Descripción / instrucciones" maxLength={4000} value={f.description} onChange={set("description")} rows={3} />
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">Participantes ({participants.length})</span>
            <input value={pFilter} onChange={(e) => setPFilter(e.target.value)} placeholder="Filtrar..." className="h-7 w-36 rounded-lg border border-[#e7ece8] bg-transparent px-2 text-[11px] dark:border-[#35473a]" />
          </div>
          <div className="max-h-44 overflow-y-auto rounded-xl border border-[#e3eae5] p-2 dark:border-[#35473a]">
            {employees.length === 0 && <p className="p-2 text-xs text-gray-400">No hay empleados registrados.</p>}
            {employees.filter((e) => e.fullName.toLowerCase().includes(pFilter.toLowerCase())).map((e) => (
              <label key={e.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-gray-50 dark:hover:bg-[#243329]">
                <input type="checkbox" className="accent-[#087c45]" checked={participants.includes(e.id)} onChange={(ev) => setParticipants(ev.target.checked ? [...participants, e.id] : participants.filter((x) => x !== e.id))} />
                {e.fullName} <span className="text-gray-400">· {e.rankName}</span>
              </label>
            ))}
          </div>
        </div>
        <FormActions onCancel={onClose} loading={pending} />
      </form>
    </Modal>
  );
}
