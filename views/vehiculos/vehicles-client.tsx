"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Car, CarFront, CheckCircle2, Pencil, Plus, Search, Trash2, UserRound, Wrench, Eye, Ban } from "lucide-react";
import { VEHICLE_STATUS, VEHICLE_TYPES, label } from "@/lib/constants";
import { fmtDateTime } from "@/lib/format";
import { api, FormActions, Modal, useAction, useFeedback } from "@/views/components/fleeca/feedback";
import { Badge, Button, EmptyState, IconButton, InfoItem, Input, PageHeader, Panel, Select, StatCard, TextArea } from "@/views/components/fleeca/ui";

type Veh = { id: string; model: string; plate: string; type: string; status: string; notes: string | null; assignedEmployeeId: string | null; assignedName: string | null; updatedAt: string };
type EmpOpt = { id: string; fullName: string; rankName: string };

export function VehiclesClient({ vehicles, employees, canManage }: { vehicles: Veh[]; employees: EmpOpt[]; canManage: boolean }) {
  const router = useRouter();
  const { confirm } = useFeedback();
  const { run, pending } = useAction();
  const [form, setForm] = useState<Veh | "new" | null>(null);
  const [detail, setDetail] = useState<Veh | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const list = useMemo(() => vehicles.filter((v) => `${v.model} ${v.plate} ${v.type} ${v.assignedName ?? ""}`.toLowerCase().includes(query.toLowerCase()) && (!status || v.status === status)), [vehicles, query, status]);

  const changeStatus = async (v: Veh, s: string) => {
    const r = await run(() => api(`/api/vehiculos/${v.id}`, { method: "PATCH", body: { status: s } }), "Disponibilidad actualizada.");
    if (r) router.refresh();
  };
  const remove = async (v: Veh) => {
    if (!(await confirm({ title: "Eliminar vehículo", message: `Se eliminará ${v.model} (${v.plate}). Esta acción no se puede deshacer.`, confirmLabel: "Eliminar", danger: true }))) return;
    const r = await run(() => api(`/api/vehiculos/${v.id}`, { method: "DELETE" }), "Vehículo eliminado.");
    if (r) router.refresh();
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Vehículos" description="Control de vehículos, disponibilidad y asignaciones." action={canManage && <Button onClick={() => setForm("new")}><Plus size={16} /> Añadir vehículo</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Vehículos" value={vehicles.length} detail="En registro" icon={CarFront} />
        <StatCard title="Disponibles" value={vehicles.filter((v) => v.status === "disponible").length} detail="Listos para asignar" icon={CheckCircle2} tone="blue" />
        <StatCard title="En mantenimiento" value={vehicles.filter((v) => v.status === "mantenimiento").length} detail="En taller" icon={Wrench} tone="amber" />
        <StatCard title="Fuera de servicio" value={vehicles.filter((v) => v.status === "fuera_servicio").length} detail="No operativos" icon={Ban} tone="rose" />
      </div>
      <Panel className="flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-xs text-gray-500">{list.length} vehículos</p>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar matrícula, modelo..." aria-label="Buscar vehículo" className="h-9 w-56 rounded-lg border border-[#e7ece8] bg-transparent pl-8 pr-3 text-xs outline-none focus:border-[#087c45] dark:border-[#35473a]" />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filtrar por estado" className="h-9 rounded-lg border border-[#e7ece8] bg-white px-2 text-xs dark:border-[#35473a] dark:bg-[#17231b]">
            <option value="">Todos los estados</option>
            {Object.entries(VEHICLE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </Panel>
      {vehicles.length === 0 ? (
        <Panel><EmptyState icon={CarFront} title="No hay vehículos registrados" description={canManage ? "Añade el primer vehículo con el botón superior." : undefined} /></Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((v) => (
            <Panel key={v.id} className="p-5">
              <div className="flex items-start justify-between">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#eaf5ee] text-[#087c45] dark:bg-[#1d3928]"><Car size={21} /></div>
                <Badge status={v.status}>{label(VEHICLE_STATUS, v.status)}</Badge>
              </div>
              <h3 className="mt-4 text-sm font-bold">{v.model}</h3>
              <p className="mt-1 text-xs text-gray-500">Matrícula: {v.plate} · {v.type}</p>
              <div className="mt-4 flex items-center gap-2 border-t border-[#edf0ee] pt-3 text-xs text-gray-500 dark:border-[#2b3b30]">
                <UserRound size={14} /> {v.assignedName ?? "Sin asignar"}
              </div>
              <div className="mt-3 flex items-center gap-1">
                {canManage && (
                  <select value={v.status} disabled={pending} onChange={(e) => changeStatus(v, e.target.value)} aria-label="Cambiar disponibilidad" className="mr-auto h-8 rounded-lg border border-[#e7ece8] bg-white px-2 text-[11px] dark:border-[#35473a] dark:bg-[#17231b]">
                    {Object.entries(VEHICLE_STATUS).map(([k, s]) => <option key={k} value={k}>{s}</option>)}
                  </select>
                )}
                <IconButton title="Ver información" onClick={() => setDetail(v)} className={canManage ? "" : "ml-auto"}><Eye size={15} /></IconButton>
                {canManage && <IconButton title="Editar" onClick={() => setForm(v)}><Pencil size={15} /></IconButton>}
                {canManage && <IconButton title="Eliminar" tone="danger" onClick={() => remove(v)} disabled={pending}><Trash2 size={15} /></IconButton>}
              </div>
            </Panel>
          ))}
          {list.length === 0 && <p className="col-span-full p-8 text-center text-xs text-gray-400">Sin resultados.</p>}
        </div>
      )}
      {form && <VehicleForm v={form === "new" ? null : form} employees={employees} onClose={() => setForm(null)} />}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? `${detail.model} · ${detail.plate}` : ""}>
        {detail && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <InfoItem label="Matrícula">{detail.plate}</InfoItem>
              <InfoItem label="Tipo">{detail.type}</InfoItem>
              <InfoItem label="Estado"><Badge status={detail.status}>{label(VEHICLE_STATUS, detail.status)}</Badge></InfoItem>
              <InfoItem label="Asignado a">{detail.assignedName ?? "Sin asignar"}</InfoItem>
              <InfoItem label="Última actualización">{fmtDateTime(detail.updatedAt)}</InfoItem>
            </div>
            {detail.notes && <p className="whitespace-pre-line rounded-xl bg-[#f8faf8] p-3 text-xs leading-6 dark:bg-[#202e24]">{detail.notes}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}

function VehicleForm({ v, employees, onClose }: { v: Veh | null; employees: EmpOpt[]; onClose: () => void }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [f, setF] = useState({ model: v?.model ?? "", plate: v?.plate ?? "", type: v?.type ?? VEHICLE_TYPES[0], status: v?.status ?? "disponible", assignedEmployeeId: v?.assignedEmployeeId ?? "", notes: v?.notes ?? "" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await run(() => (v ? api(`/api/vehiculos/${v.id}`, { method: "PATCH", body: f }) : api("/api/vehiculos", { body: f })), v ? "Vehículo actualizado." : "Vehículo registrado.");
    if (r) {
      onClose();
      router.refresh();
    }
  };
  return (
    <Modal open onClose={onClose} title={v ? "Editar vehículo" : "Registrar vehículo"}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Modelo" required maxLength={80} value={f.model} onChange={set("model")} placeholder="Ej. Baller LE" />
          <Input label="Matrícula" required maxLength={16} value={f.plate} onChange={set("plate")} placeholder="FS-001" />
          <Select label="Tipo" value={f.type} onChange={set("type")}>
            {[...new Set([...VEHICLE_TYPES, f.type])].map((t) => <option key={t}>{t}</option>)}
          </Select>
          <Select label="Estado" value={f.status} onChange={set("status")}>
            {Object.entries(VEHICLE_STATUS).map(([k, s]) => <option key={k} value={k}>{s}</option>)}
          </Select>
          <Select className="md:col-span-2" label="Asignado a" value={f.assignedEmployeeId} onChange={set("assignedEmployeeId")}>
            <option value="">Sin asignar</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName} · {e.rankName}</option>)}
          </Select>
        </div>
        <TextArea label="Observaciones" maxLength={2000} value={f.notes} onChange={set("notes")} rows={3} />
        <FormActions onCancel={onClose} loading={pending} />
      </form>
    </Modal>
  );
}
