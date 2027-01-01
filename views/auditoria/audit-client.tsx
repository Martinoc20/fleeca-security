"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, History, Search, RotateCcw } from "lucide-react";
import { fmtDateTime } from "@/lib/format";
import { api, Modal } from "@/views/components/fleeca/feedback";
import { Button, EmptyState, IconButton, PageHeader, Panel, Skeleton, Table, Badge } from "@/views/components/fleeca/ui";

type Log = { id: number; actorName: string; action: string; entityType: string; entityId: string | null; summary: string; metadata: Record<string, unknown> | null; ipAddress: string | null; createdAt: string };

const ENTITIES: Record<string, string> = {
  empleado: "Empleados",
  cuenta: "Cuentas",
  operacion: "Operaciones",
  vehiculo: "Vehículos",
  finanzas: "Finanzas",
  disciplina: "Disciplina",
  comunicado: "Comunicados",
  solicitud: "Solicitudes",
  candidato: "Candidatos",
  rrhh: "RRHH",
  bot: "Fleeca Bot",
  configuracion: "Configuración",
  rango: "Permisos de rango",
};

export function AuditClient() {
  const [q, setQ] = useState("");
  const [entity, setEntity] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ logs: Log[]; hasMore: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<Log | null>(null);
  const [applied, setApplied] = useState({ q: "", entity: "", from: "", to: "" });

  const params = useCallback(
    (extra: Record<string, string> = {}) => {
      const sp = new URLSearchParams();
      if (applied.q) sp.set("q", applied.q);
      if (applied.entity) sp.set("entidad", applied.entity);
      if (applied.from) sp.set("desde", applied.from);
      if (applied.to) sp.set("hasta", applied.to);
      Object.entries(extra).forEach(([k, v]) => sp.set(k, v));
      return sp.toString();
    },
    [applied],
  );

  useEffect(() => {
    let cancelled = false;
    api<{ logs: Log[]; hasMore: boolean }>(`/api/auditoria?${params({ pagina: String(page) })}`)
      .then((r) => !cancelled && (setData(r), setError(null)))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "No se pudo cargar la auditoría."));
    return () => {
      cancelled = true;
    };
  }, [params, page]);

  const apply = () => {
    setData(null);
    setPage(1);
    setApplied({ q: q.trim(), entity, from, to });
  };
  const reset = () => {
    setQ(""); setEntity(""); setFrom(""); setTo("");
    setData(null);
    setPage(1);
    setApplied({ q: "", entity: "", from: "", to: "" });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Auditoría"
        description="Registro inalterable de las acciones realizadas en la plataforma."
        action={<a href={`/api/auditoria?${params({ formato: "csv" })}`}><Button variant="ghost"><Download size={14} /> Exportar CSV</Button></a>}
      />
      <Panel className="p-4">
        <form onSubmit={(e) => { e.preventDefault(); apply(); }} className="flex flex-wrap items-end gap-2">
          <label className="flex-1">
            <span className="mb-1 block text-[11px] font-semibold text-gray-500">Buscar</span>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Usuario, acción o descripción" className="h-9 w-full min-w-48 rounded-lg border border-[#e7ece8] bg-transparent pl-8 pr-3 text-xs outline-none focus:border-[#087c45] dark:border-[#35473a]" />
            </div>
          </label>
          <label>
            <span className="mb-1 block text-[11px] font-semibold text-gray-500">Módulo</span>
            <select value={entity} onChange={(e) => setEntity(e.target.value)} className="h-9 rounded-lg border border-[#e7ece8] bg-white px-2 text-xs dark:border-[#35473a] dark:bg-[#17231b]">
              <option value="">Todos</option>
              {Object.entries(ENTITIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-[11px] font-semibold text-gray-500">Desde</span>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 rounded-lg border border-[#e7ece8] bg-transparent px-2 text-xs dark:border-[#35473a]" />
          </label>
          <label>
            <span className="mb-1 block text-[11px] font-semibold text-gray-500">Hasta</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 rounded-lg border border-[#e7ece8] bg-transparent px-2 text-xs dark:border-[#35473a]" />
          </label>
          <Button type="submit" size="sm" className="h-9">Filtrar</Button>
          <IconButton title="Limpiar filtros" onClick={reset}><RotateCcw size={15} /></IconButton>
        </form>
      </Panel>
      <Panel className="overflow-hidden">
        {error && <p className="m-5 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
        {!data && !error && <div className="space-y-2 p-5">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>}
        {data && data.logs.length === 0 && <EmptyState icon={History} title="No hay registros" description="No se encontraron acciones con los filtros aplicados." />}
        {data && data.logs.length > 0 && (
          <Table head={["Fecha", "Usuario", "Módulo", "Acción", "Descripción"]} minWidth={860}>
            {data.logs.map((l) => (
              <tr key={l.id} onClick={() => setDetail(l)} className="cursor-pointer hover:bg-[#fbfdfb] dark:hover:bg-[#1d2b21]">
                <td className="whitespace-nowrap px-5 py-3 text-xs text-gray-500">{fmtDateTime(l.createdAt)}</td>
                <td className="px-4 py-3 text-xs font-semibold">{l.actorName}</td>
                <td className="px-4 py-3"><Badge tone="gray">{ENTITIES[l.entityType] ?? l.entityType}</Badge></td>
                <td className="px-4 py-3 font-mono text-[10px] text-gray-500">{l.action}</td>
                <td className="px-4 py-3 text-xs">{l.summary}</td>
              </tr>
            ))}
          </Table>
        )}
        {data && (page > 1 || data.hasMore) && (
          <div className="flex items-center justify-between border-t border-[#edf0ee] p-4 text-xs dark:border-[#2b3b30]">
            <Button variant="ghost" size="sm" disabled={page === 1} onClick={() => { setData(null); setPage(page - 1); }}><ChevronLeft size={14} /> Anterior</Button>
            <span className="text-gray-500">Página {page}</span>
            <Button variant="ghost" size="sm" disabled={!data.hasMore} onClick={() => { setData(null); setPage(page + 1); }}>Siguiente <ChevronRight size={14} /></Button>
          </div>
        )}
      </Panel>
      <Modal open={!!detail} onClose={() => setDetail(null)} title="Detalle del registro" description={detail ? fmtDateTime(detail.createdAt) : undefined}>
        {detail && (
          <dl className="space-y-3 text-xs">
            {[
              ["Usuario", detail.actorName],
              ["Acción", detail.action],
              ["Módulo", ENTITIES[detail.entityType] ?? detail.entityType],
              ["Identificador", detail.entityId ?? "—"],
              ["Descripción", detail.summary],
              ["IP", detail.ipAddress ?? "—"],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[110px_1fr] gap-2"><dt className="text-gray-500">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>
            ))}
            {detail.metadata && Object.keys(detail.metadata).length > 0 && (
              <pre className="overflow-x-auto rounded-xl bg-[#f8faf8] p-3 font-mono text-[11px] dark:bg-[#202e24]">{JSON.stringify(detail.metadata, null, 2)}</pre>
            )}
          </dl>
        )}
      </Modal>
    </div>
  );
}
