"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Megaphone, Pencil, Pin, PinOff, Plus, Search, Send, Trash2, UserRound, Undo2 } from "lucide-react";
import { NOTICE_STATUS, label } from "@/lib/constants";
import { fmtDateTime } from "@/lib/format";
import { api, Modal, useAction, useFeedback } from "@/views/components/fleeca/feedback";
import { Badge, Button, EmptyState, IconButton, Input, PageHeader, Panel, TextArea, Toggle, cx } from "@/views/components/fleeca/ui";

type Notice = { id: string; title: string; content: string; status: string; pinned: boolean; authorName: string; publishedAt: string | null; createdAt: string; updatedAt: string };

export function NoticesClient({ notices, canManage }: { notices: Notice[]; canManage: boolean }) {
  const router = useRouter();
  const { confirm } = useFeedback();
  const { run, pending } = useAction();
  const [form, setForm] = useState<Notice | "new" | null>(null);
  const [view, setView] = useState<"publicado" | "borrador">("publicado");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Notice | null>(null);

  const list = useMemo(() => notices.filter((n) => n.status === view && `${n.title} ${n.content} ${n.authorName}`.toLowerCase().includes(query.toLowerCase())), [notices, view, query]);

  const patch = async (n: Notice, body: Record<string, unknown>, msg: string) => {
    const r = await run(() => api(`/api/comunicados/${n.id}`, { method: "PATCH", body }), msg);
    if (r) router.refresh();
  };
  const remove = async (n: Notice) => {
    if (!(await confirm({ title: "Eliminar comunicado", message: `Se eliminará «${n.title}».`, confirmLabel: "Eliminar", danger: true }))) return;
    const r = await run(() => api(`/api/comunicados/${n.id}`, { method: "DELETE" }), "Comunicado eliminado.");
    if (r) router.refresh();
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Comunicados" description="Anuncios e información institucional para todo el personal." action={canManage && <Button onClick={() => setForm("new")}><Plus size={16} /> Nuevo comunicado</Button>} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {canManage ? (
          <div className="flex gap-1 rounded-xl border border-[#e7ece8] bg-white p-1 dark:border-[#35473a] dark:bg-[#17231b]">
            {(["publicado", "borrador"] as const).map((v) => (
              <button key={v} onClick={() => setView(v)} className={cx("rounded-lg px-4 py-2 text-xs font-semibold", view === v ? "bg-[#087c45] text-white" : "text-gray-500 hover:bg-gray-50 dark:hover:bg-[#243329]")}>
                {v === "publicado" ? "Publicados" : "Borradores"} ({notices.filter((n) => n.status === v).length})
              </button>
            ))}
          </div>
        ) : <span />}
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar comunicados..." aria-label="Buscar comunicados" className="h-9 w-60 rounded-lg border border-[#e7ece8] bg-white pl-8 pr-3 text-xs outline-none focus:border-[#087c45] dark:border-[#35473a] dark:bg-[#17231b]" />
        </div>
      </div>
      {list.length === 0 ? (
        <Panel><EmptyState icon={Megaphone} title={view === "publicado" ? "No hay comunicados publicados" : "No hay borradores"} /></Panel>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {list.map((n) => (
            <Panel key={n.id} className={cx("flex flex-col p-5", n.pinned && "border-[#9fd3b2] dark:border-[#2f6b45]")}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-2">
                  <Badge status={n.status}>{label(NOTICE_STATUS, n.status)}</Badge>
                  {n.pinned && <Badge tone="green">Destacado</Badge>}
                </div>
                <span className="text-[10px] text-gray-400">{fmtDateTime(n.publishedAt ?? n.createdAt)}</span>
              </div>
              <button onClick={() => setOpen(n)} className="mt-4 text-left">
                <h3 className="text-base font-bold hover:underline">{n.title}</h3>
                <p className="mt-2 line-clamp-4 whitespace-pre-line text-xs leading-6 text-gray-500 dark:text-gray-400">{n.content}</p>
              </button>
              <div className="mt-auto flex items-center gap-2 border-t border-[#edf0ee] pt-3 text-[10px] text-gray-400 dark:border-[#2b3b30]" style={{ marginTop: "1.25rem" }}>
                <UserRound size={13} /> {n.authorName}
                {canManage && (
                  <div className="ml-auto flex gap-1">
                    {n.status === "borrador" ? (
                      <Button size="sm" loading={pending} onClick={() => patch(n, { status: "publicado" }, "Comunicado publicado.")}><Send size={12} /> Publicar</Button>
                    ) : (
                      <IconButton title="Retirar publicación" disabled={pending} onClick={() => patch(n, { status: "borrador" }, "Publicación retirada.")}><Undo2 size={15} /></IconButton>
                    )}
                    <IconButton title={n.pinned ? "Quitar destacado" : "Destacar"} disabled={pending} onClick={() => patch(n, { pinned: !n.pinned }, n.pinned ? "Ya no está destacado." : "Comunicado destacado.")}>{n.pinned ? <PinOff size={15} /> : <Pin size={15} />}</IconButton>
                    <IconButton title="Editar" onClick={() => setForm(n)}><Pencil size={15} /></IconButton>
                    <IconButton title="Eliminar" tone="danger" disabled={pending} onClick={() => remove(n)}><Trash2 size={15} /></IconButton>
                  </div>
                )}
              </div>
            </Panel>
          ))}
        </div>
      )}
      {form && <NoticeForm notice={form === "new" ? null : form} onClose={() => setForm(null)} />}
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ""} description={open ? `${open.authorName} · ${fmtDateTime(open.publishedAt ?? open.createdAt)}` : undefined} size="lg">
        <p className="whitespace-pre-line text-sm leading-7">{open?.content}</p>
      </Modal>
    </div>
  );
}

function NoticeForm({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [title, setTitle] = useState(notice?.title ?? "");
  const [content, setContent] = useState(notice?.content ?? "");
  const [pinned, setPinned] = useState(notice?.pinned ?? false);
  const save = async (status: "borrador" | "publicado") => {
    const body = { title, content, pinned, status };
    const r = await run(
      () => (notice ? api(`/api/comunicados/${notice.id}`, { method: "PATCH", body }) : api("/api/comunicados", { body })),
      status === "publicado" ? "Comunicado publicado y notificado al personal." : "Borrador guardado.",
    );
    if (r) {
      onClose();
      router.refresh();
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void save("publicado");
  };
  return (
    <Modal open onClose={onClose} title={notice ? "Editar comunicado" : "Nuevo comunicado"} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <Input label="Título" required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextArea label="Contenido" required maxLength={10000} value={content} onChange={(e) => setContent(e.target.value)} rows={9} />
        <Toggle checked={pinned} onChange={setPinned} label="Destacar comunicado" description="Aparece primero en el listado y en el dashboard." />
        <div className="flex flex-wrap justify-end gap-2 border-t border-[#edf0ee] pt-4 dark:border-[#2b3b30]">
          <Button variant="ghost" onClick={onClose} disabled={pending}>Cancelar</Button>
          <Button variant="ghost" loading={pending} disabled={!title.trim() || !content.trim()} onClick={() => save("borrador")}>Guardar borrador</Button>
          <Button type="submit" loading={pending}><Send size={14} /> {notice?.status === "publicado" ? "Guardar cambios" : "Publicar"}</Button>
        </div>
      </form>
    </Modal>
  );
}
