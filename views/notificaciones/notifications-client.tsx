"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { fmtDateTime } from "@/lib/format";
import { api, useAction, useFeedback } from "@/views/components/fleeca/feedback";
import { Button, EmptyState, PageHeader, Panel, cx } from "@/views/components/fleeca/ui";

type Item = { id: string; title: string; body: string; link: string | null; category: string; read: boolean; createdAt: string };

export function NotificationsClient({ items }: { items: Item[] }) {
  const router = useRouter();
  const { confirm } = useFeedback();
  const { run, pending } = useAction();
  const [filter, setFilter] = useState<"todas" | "noleidas">("todas");
  const unread = items.filter((i) => !i.read).length;
  const list = filter === "noleidas" ? items.filter((i) => !i.read) : items;

  const markAll = async () => {
    const r = await run(() => api("/api/notificaciones", { method: "PATCH", body: { all: true } }), "Todas marcadas como leídas.");
    if (r) router.refresh();
  };
  const clean = async () => {
    if (!(await confirm({ title: "Limpiar notificaciones leídas", message: "Se eliminarán las notificaciones que ya has leído.", confirmLabel: "Limpiar", danger: true }))) return;
    const r = await run(() => api("/api/notificaciones", { method: "DELETE" }), "Notificaciones leídas eliminadas.");
    if (r) router.refresh();
  };
  const open = async (i: Item) => {
    if (!i.read) await api("/api/notificaciones", { method: "PATCH", body: { ids: [i.id] } }).catch(() => undefined);
    if (i.link) router.push(i.link);
    else router.refresh();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notificaciones"
        description={unread ? `${unread} sin leer` : "Estás al día."}
        action={
          <>
            <Button variant="ghost" disabled={!unread} loading={pending} onClick={markAll}><CheckCheck size={14} /> Marcar todas como leídas</Button>
            <Button variant="ghost" disabled={items.every((i) => !i.read) || pending} onClick={clean}><Trash2 size={14} /> Limpiar leídas</Button>
          </>
        }
      />
      <div className="flex w-fit gap-1 rounded-xl border border-[#e7ece8] bg-white p-1 dark:border-[#35473a] dark:bg-[#17231b]">
        {([["todas", "Todas"], ["noleidas", `Sin leer (${unread})`]] as const).map(([k, v]) => (
          <button key={k} onClick={() => setFilter(k)} className={cx("rounded-lg px-4 py-2 text-xs font-semibold", filter === k ? "bg-[#087c45] text-white" : "text-gray-500 hover:bg-gray-50 dark:hover:bg-[#243329]")}>{v}</button>
        ))}
      </div>
      <Panel className="divide-y divide-[#edf0ee] dark:divide-[#2b3b30]">
        {list.length === 0 ? (
          <EmptyState icon={Bell} title={filter === "noleidas" ? "No tienes notificaciones sin leer" : "No tienes notificaciones"} />
        ) : (
          list.map((i) => (
            <button key={i.id} onClick={() => open(i)} className={cx("flex w-full items-start gap-3 p-4 text-left transition hover:bg-[#fbfdfb] dark:hover:bg-[#1d2b21]", !i.read && "bg-[#f3faf5] dark:bg-[#1a2d20]")}>
              <span className={cx("mt-1.5 h-2 w-2 shrink-0 rounded-full", i.read ? "bg-transparent" : "bg-[#087c45]")} />
              <span className="min-w-0 flex-1">
                <span className={cx("block text-xs", !i.read && "font-bold")}>{i.title}</span>
                <span className="mt-0.5 block text-xs text-gray-500">{i.body}</span>
                <span className="mt-1 block text-[10px] text-gray-400">{fmtDateTime(i.createdAt)}{i.link ? " · Abrir" : ""}</span>
              </span>
            </button>
          ))
        )}
      </Panel>
      {items.length >= 200 && <p className="text-center text-[11px] text-gray-400">Se muestran las 200 más recientes. Limpia las leídas para ver las anteriores.</p>}
    </div>
  );
}
