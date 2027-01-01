"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarOff, Check, Clock3, Download, FileText, FolderOpen, MessageSquare, Paperclip, Plus, UserMinus, X, Ban, ImageIcon, Eye } from "lucide-react";
import { ATTACHMENT_MIME, MAX_ATTACHMENTS, MAX_TOTAL_UPLOAD_BYTES, REQUEST_STATUS, REQUEST_TYPES, label } from "@/lib/constants";
import { fmtBytes, fmtDate, fmtDateTime, todayISO } from "@/lib/format";
import { api, FormActions, Modal, useAction, useFeedback } from "@/views/components/fleeca/feedback";
import { Badge, Button, EmptyState, IconButton, InfoItem, Input, PageHeader, Panel, Select, StatCard, Table, TextArea, cx } from "@/views/components/fleeca/ui";

type Req = { id: string; type: string; reason: string; startDate: string; endDate: string | null; status: string; createdAt: string; employeeId: string; employeeName: string; rankName: string; files: number; reviewable: boolean };
type Detail = {
  request: { id: string; type: string; reason: string; description: string; startDate: string; endDate: string | null; status: string; reviewNote: string | null; createdAt: string; employeeId: string; employeeName: string; rankName: string };
  attachments: { id: string; name: string; mimeType: string; size: number }[];
  events: { id: number; action: string; note: string | null; actorName: string; createdAt: string }[];
  canReview: boolean;
  canCancel: boolean;
};

const EVENT_LABEL: Record<string, string> = { creada: "Solicitud creada", aprobada: "Aprobada", rechazada: "Rechazada", cancelada: "Cancelada", observacion: "Observación" };

export function ResourcesClient({ hasEmployee, isReviewer, mine, all }: { hasEmployee: boolean; isReviewer: boolean; mine: Req[]; all: Req[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const [view, setView] = useState<"mias" | "revision">(params.get("vista") === "revision" && isReviewer ? "revision" : hasEmployee ? "mias" : isReviewer ? "revision" : "mias");
  const [newType, setNewType] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(params.get("solicitud"));
  const [statusFilter, setStatusFilter] = useState("pendiente");

  useEffect(() => {
    const id = params.get("solicitud");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (id) setDetailId(id);
  }, [params]);

  const closeDetail = () => {
    setDetailId(null);
    if (params.get("solicitud")) router.replace("/recursos" + (view === "revision" ? "?vista=revision" : ""));
  };

  const reviewList = useMemo(() => all.filter((r) => !statusFilter || r.status === statusFilter), [all, statusFilter]);

  return (
    <div className="space-y-5">
      <PageHeader title="Recursos para empleados" description="Solicitudes de ausencia y baja de actividad, con seguimiento de su estado." />
      {isReviewer && (
        <div className="flex w-fit gap-1 rounded-xl border border-[#e7ece8] bg-white p-1 dark:border-[#35473a] dark:bg-[#17231b]">
          {hasEmployee && <button onClick={() => setView("mias")} className={cx("rounded-lg px-4 py-2 text-xs font-semibold", view === "mias" ? "bg-[#087c45] text-white" : "text-gray-500 hover:bg-gray-50 dark:hover:bg-[#243329]")}>Mis solicitudes</button>}
          <button onClick={() => setView("revision")} className={cx("rounded-lg px-4 py-2 text-xs font-semibold", view === "revision" ? "bg-[#087c45] text-white" : "text-gray-500 hover:bg-gray-50 dark:hover:bg-[#243329]")}>
            Revisión {all.filter((r) => r.status === "pendiente").length > 0 && <span className="ml-1 rounded-full bg-amber-400 px-1.5 text-[10px] text-amber-950">{all.filter((r) => r.status === "pendiente").length}</span>}
          </button>
        </div>
      )}

      {view === "mias" ? (
        !hasEmployee ? (
          <Panel><EmptyState icon={FolderOpen} title="Tu cuenta no está vinculada a una ficha de empleado" description="Para enviar solicitudes, la administración debe vincular tu cuenta con tu ficha." /></Panel>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <button onClick={() => setNewType("ausencia")} className="text-left">
                <Panel className="flex items-center gap-4 p-5 transition hover:border-[#b8d9c4]">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/40"><CalendarOff size={22} /></div>
                  <div className="flex-1"><p className="text-sm font-bold">Solicitar ausencia</p><p className="mt-1 text-xs text-gray-500">Periodo con fecha de inicio y de finalización.</p></div>
                  <Plus size={18} className="text-[#087c45]" />
                </Panel>
              </button>
              <button onClick={() => setNewType("baja_actividad")} className="text-left">
                <Panel className="flex items-center gap-4 p-5 transition hover:border-[#b8d9c4]">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-950/40"><UserMinus size={22} /></div>
                  <div className="flex-1"><p className="text-sm font-bold">Solicitar baja de actividad</p><p className="mt-1 text-xs text-gray-500">Fecha de finalización opcional.</p></div>
                  <Plus size={18} className="text-[#087c45]" />
                </Panel>
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard title="Pendientes" value={mine.filter((r) => r.status === "pendiente").length} icon={Clock3} tone="blue" />
              <StatCard title="Aprobadas" value={mine.filter((r) => r.status === "aprobada").length} icon={Check} />
              <StatCard title="Rechazadas" value={mine.filter((r) => r.status === "rechazada").length} icon={X} tone="rose" />
            </div>
            <Panel className="overflow-hidden">
              <div className="p-5"><h3 className="text-sm font-bold">Mis solicitudes</h3><p className="mt-1 text-xs text-gray-500">Consulta el estado y el historial de cada solicitud.</p></div>
              {mine.length === 0 ? <EmptyState icon={FolderOpen} title="Todavía no has enviado solicitudes" /> : <RequestTable rows={mine} onOpen={setDetailId} showEmployee={false} />}
            </Panel>
          </>
        )
      ) : (
        <Panel className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5">
            <div><h3 className="text-sm font-bold">Solicitudes del personal</h3><p className="mt-1 text-xs text-gray-500">Aprueba o rechaza y consulta adjuntos e historial.</p></div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filtrar estado" className="h-9 rounded-lg border border-[#e7ece8] bg-white px-2 text-xs dark:border-[#35473a] dark:bg-[#17231b]">
              <option value="">Todas</option>
              {Object.entries(REQUEST_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          {reviewList.length === 0 ? <EmptyState icon={FolderOpen} title="No hay solicitudes en este estado" /> : <RequestTable rows={reviewList} onOpen={setDetailId} showEmployee />}
        </Panel>
      )}

      {newType && <NewRequestModal type={newType} onClose={() => setNewType(null)} />}
      {detailId && <DetailModal id={detailId} onClose={closeDetail} />}
    </div>
  );
}

function RequestTable({ rows, onOpen, showEmployee }: { rows: Req[]; onOpen: (id: string) => void; showEmployee: boolean }) {
  return (
    <Table head={[...(showEmployee ? ["Empleado"] : []), "Tipo", "Motivo", "Periodo", "Adjuntos", "Estado", ""]} minWidth={760}>
      {rows.map((r) => (
        <tr key={r.id} className="hover:bg-[#fbfdfb] dark:hover:bg-[#1d2b21]">
          {showEmployee && <td className="px-5 py-3"><Link href={`/personal/${r.employeeId}`} className="text-xs font-semibold hover:underline">{r.employeeName}</Link><small className="block text-[10px] text-gray-500">{r.rankName}</small></td>}
          <td className={cx("py-3 text-xs", showEmployee ? "px-4" : "px-5")}>{label(REQUEST_TYPES, r.type)}</td>
          <td className="max-w-52 px-4 py-3 text-xs"><span className="line-clamp-1">{r.reason}</span></td>
          <td className="px-4 py-3 text-xs text-gray-500">{fmtDate(r.startDate)} → {r.endDate ? fmtDate(r.endDate) : "Indefinida"}</td>
          <td className="px-4 py-3 text-xs text-gray-500">{r.files > 0 ? <span className="inline-flex items-center gap-1"><Paperclip size={12} />{r.files}</span> : "—"}</td>
          <td className="px-4 py-3"><Badge status={r.status}>{label(REQUEST_STATUS, r.status)}</Badge></td>
          <td className="px-4 py-3"><IconButton title="Ver solicitud" onClick={() => onOpen(r.id)}><Eye size={15} /></IconButton></td>
        </tr>
      ))}
    </Table>
  );
}

function NewRequestModal({ type: initialType, onClose }: { type: string; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useFeedback();
  const { run, pending } = useAction();
  const [type, setType] = useState(initialType);
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const total = files.reduce((s, f) => s + f.size, 0);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    for (const f of Array.from(list)) {
      if (!(f.type in ATTACHMENT_MIME)) { toast(`${f.name}: tipo no permitido.`, "error"); continue; }
      if (next.length >= MAX_ATTACHMENTS) { toast(`Máximo ${MAX_ATTACHMENTS} archivos.`, "error"); break; }
      next.push(f);
    }
    if (next.reduce((s, f) => s + f.size, 0) > MAX_TOTAL_UPLOAD_BYTES) return toast("El total de archivos supera 4 MB.", "error");
    setFiles(next);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const form = new FormData();
    form.append("type", type);
    form.append("reason", reason);
    form.append("description", description);
    form.append("startDate", startDate);
    if (endDate) form.append("endDate", endDate);
    files.forEach((f) => form.append("files", f));
    const r = await run(() => api("/api/solicitudes", { form }), "Solicitud enviada. La administración ha sido notificada.");
    if (r) {
      onClose();
      router.refresh();
    }
  };

  return (
    <Modal open onClose={onClose} title="Nueva solicitud" description="Completa la información. Podrás consultar su estado en todo momento." size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Select label="Tipo de solicitud" value={type} onChange={(e) => setType(e.target.value)}>
            {Object.entries(REQUEST_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Input label="Motivo" required maxLength={120} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej. Viaje, motivos personales..." />
          <Input label="Fecha de inicio" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <Input label="Fecha de finalización" type="date" required={type === "ausencia"} min={startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} hint={type === "ausencia" ? undefined : "Opcional"} />
        </div>
        <TextArea label="Descripción" required maxLength={4000} value={description} onChange={(e) => setDescription(e.target.value)} rows={4} />
        <div>
          <p className="mb-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300">Archivos e imágenes adjuntos <span className="font-normal text-gray-400">(PNG, JPG, WEBP, GIF, PDF o TXT · máx. {MAX_ATTACHMENTS} archivos, 4 MB en total)</span></p>
          <input ref={inputRef} type="file" multiple accept={Object.keys(ATTACHMENT_MIME).join(",")} className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          <button type="button" onClick={() => inputRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#d5e2d9] p-4 text-xs text-gray-500 hover:border-[#087c45] hover:text-[#087c45] dark:border-[#35473a]">
            <Paperclip size={15} /> Seleccionar archivos
          </button>
          {files.length > 0 && (
            <ul className="mt-2 space-y-1">
              {files.map((f, i) => (
                <li key={i} className="flex items-center gap-2 rounded-lg bg-[#f8faf8] px-3 py-2 text-xs dark:bg-[#202e24]">
                  {f.type.startsWith("image/") ? <ImageIcon size={14} /> : <FileText size={14} />}
                  <span className="flex-1 truncate">{f.name}</span>
                  <span className="text-gray-400">{fmtBytes(f.size)}</span>
                  <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label="Quitar archivo" className="text-rose-500"><X size={14} /></button>
                </li>
              ))}
              <li className="text-right text-[10px] text-gray-400">Total: {fmtBytes(total)}</li>
            </ul>
          )}
        </div>
        <FormActions onCancel={onClose} loading={pending} submitLabel="Enviar solicitud" />
      </form>
    </Modal>
  );
}

function DetailModal({ id, onClose }: { id: string; onClose: () => void }) {
  const router = useRouter();
  const { confirm } = useFeedback();
  const { run, pending } = useAction();
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await api<Detail>(`/api/solicitudes/${id}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar la solicitud.");
    }
  }, [id]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => void load(), [load]);

  const act = async (action: "aprobar" | "rechazar" | "observacion" | "cancelar") => {
    if (action === "cancelar" && !(await confirm({ title: "Cancelar solicitud", message: "La solicitud quedará cancelada y no se revisará.", confirmLabel: "Cancelar solicitud", danger: true }))) return;
    if (action === "rechazar" && data?.request.status === "aprobada" && !(await confirm({ title: "Revocar aprobación", message: "La solicitud pasará a rechazada y el estado del empleado volverá a Activo si dependía de ella.", confirmLabel: "Revocar", danger: true }))) return;
    const msgs = { aprobar: "Solicitud aprobada.", rechazar: "Solicitud rechazada.", observacion: "Observación añadida.", cancelar: "Solicitud cancelada." };
    const r = await run(() => api(`/api/solicitudes/${id}`, { method: "PATCH", body: { action, note } }), msgs[action]);
    if (r) {
      setNote("");
      await load();
      router.refresh();
    }
  };

  return (
    <Modal open onClose={onClose} title="Detalle de la solicitud" size="lg">
      {error && <p className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
      {!data && !error && <div className="h-40 animate-pulse rounded-xl bg-gray-100 dark:bg-[#223329]" />}
      {data && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <InfoItem label="Empleado"><Link href={`/personal/${data.request.employeeId}`} className="hover:underline">{data.request.employeeName}</Link> · {data.request.rankName}</InfoItem>
            <InfoItem label="Tipo">{label(REQUEST_TYPES, data.request.type)}</InfoItem>
            <InfoItem label="Estado"><Badge status={data.request.status}>{label(REQUEST_STATUS, data.request.status)}</Badge></InfoItem>
            <InfoItem label="Inicio">{fmtDate(data.request.startDate)}</InfoItem>
            <InfoItem label="Finalización">{data.request.endDate ? fmtDate(data.request.endDate) : "Sin fecha"}</InfoItem>
            <InfoItem label="Enviada">{fmtDateTime(data.request.createdAt)}</InfoItem>
          </div>
          <div>
            <p className="text-xs font-semibold">Motivo: {data.request.reason}</p>
            <p className="mt-2 whitespace-pre-line rounded-xl bg-[#f8faf8] p-3 text-xs leading-6 dark:bg-[#202e24]">{data.request.description}</p>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold">Adjuntos ({data.attachments.length})</p>
            {data.attachments.length === 0 ? <p className="text-xs text-gray-400">Sin archivos adjuntos.</p> : (
              <div className="grid gap-2 sm:grid-cols-2">
                {data.attachments.map((f) => (
                  <div key={f.id} className="flex items-center gap-3 rounded-xl border border-[#edf0ee] p-2 dark:border-[#35473a]">
                    {f.mimeType.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <a href={`/api/archivos/${f.id}`} target="_blank" rel="noreferrer"><img src={`/api/archivos/${f.id}`} alt={f.name} className="h-12 w-12 rounded-lg object-cover" /></a>
                    ) : (
                      <div className="grid h-12 w-12 place-items-center rounded-lg bg-[#eaf5ee] text-[#087c45] dark:bg-[#1d3928]"><FileText size={18} /></div>
                    )}
                    <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{f.name}</p><p className="text-[10px] text-gray-400">{fmtBytes(f.size)}</p></div>
                    <a href={`/api/archivos/${f.id}?descargar=1`} title="Descargar" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-[#29382e]"><Download size={15} /></a>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold">Historial</p>
            <ol className="relative space-y-3 border-l border-[#e3eae5] pl-5 dark:border-[#35473a]">
              {data.events.map((ev) => (
                <li key={ev.id}>
                  <span className="absolute -left-1.5 mt-1 h-3 w-3 rounded-full border-2 border-white bg-[#087c45] dark:border-[#17231b]" />
                  <p className="text-xs font-semibold">{EVENT_LABEL[ev.action] ?? ev.action} <span className="font-normal text-gray-500">· {ev.actorName}</span></p>
                  {ev.note && <p className="mt-0.5 flex gap-1 text-xs text-gray-600 dark:text-gray-300"><MessageSquare size={12} className="mt-0.5 shrink-0" />{ev.note}</p>}
                  <p className="text-[10px] text-gray-400">{fmtDateTime(ev.createdAt)}</p>
                </li>
              ))}
            </ol>
          </div>
          {(data.canReview || data.canCancel) && (
            <div className="space-y-3 border-t border-[#edf0ee] pt-4 dark:border-[#2b3b30]">
              {data.canReview && <TextArea label="Observación" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Se envía al empleado junto con la resolución" />}
              <div className="flex flex-wrap justify-end gap-2">
                {data.canCancel && <Button variant="ghost" loading={pending} onClick={() => act("cancelar")}><Ban size={14} /> Cancelar solicitud</Button>}
                {data.canReview && (
                  <>
                    <Button variant="ghost" disabled={pending || !note.trim()} onClick={() => act("observacion")}><MessageSquare size={14} /> Añadir observación</Button>
                    {(data.request.status === "pendiente" || data.request.status === "aprobada") && (
                      <Button variant="danger" loading={pending} onClick={() => act("rechazar")}><X size={14} /> {data.request.status === "aprobada" ? "Revocar" : "Rechazar"}</Button>
                    )}
                    {data.request.status === "pendiente" && <Button loading={pending} onClick={() => act("aprobar")}><Check size={14} /> Aprobar</Button>}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
