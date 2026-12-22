"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CircleDollarSign, Download, Pencil, Plus, Search, Trash2, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { TRANSACTION_CATEGORIES, TRANSACTION_TYPES, label } from "@/lib/constants";
import { fmtDate, fmtMoney, todayISO } from "@/lib/format";
import { api, FormActions, Modal, useAction, useFeedback } from "@/views/components/fleeca/feedback";
import { Badge, Button, EmptyState, IconButton, Input, PageHeader, Panel, Select, StatCard, Table, TextArea, cx } from "@/views/components/fleeca/ui";

type Tx = { id: string; type: string; concept: string; category: string; amount: number; date: string; notes: string | null; employeeId: string | null; employeeName: string | null };

export function FinanceClient({ transactions, employees, canManage }: { transactions: Tx[]; employees: { id: string; fullName: string }[]; canManage: boolean }) {
  const router = useRouter();
  const { confirm } = useFeedback();
  const { run, pending } = useAction();
  const [form, setForm] = useState<Tx | "new" | null>(null);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [month, setMonth] = useState("");

  const months = useMemo(() => [...new Set(transactions.map((t) => t.date.slice(0, 7)))].sort().reverse(), [transactions]);
  const list = useMemo(
    () => transactions.filter((t) => `${t.concept} ${t.category} ${t.employeeName ?? ""}`.toLowerCase().includes(query.toLowerCase()) && (!type || t.type === type) && (!month || t.date.startsWith(month))),
    [transactions, query, type, month],
  );
  const income = list.filter((t) => t.type === "ingreso").reduce((s, t) => s + t.amount, 0);
  const expense = list.filter((t) => t.type === "gasto").reduce((s, t) => s + t.amount, 0);
  const byCategory = useMemo(() => {
    const m = new Map<string, number>();
    list.filter((t) => t.type === "gasto").forEach((t) => m.set(t.category, (m.get(t.category) ?? 0) + t.amount));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [list]);

  const remove = async (t: Tx) => {
    if (!(await confirm({ title: "Eliminar movimiento", message: `Se eliminará «${t.concept}» (${fmtMoney(t.amount)}). Quedará constancia en la auditoría.`, confirmLabel: "Eliminar", danger: true }))) return;
    const r = await run(() => api(`/api/finanzas/${t.id}`, { method: "DELETE" }), "Movimiento eliminado.");
    if (r) router.refresh();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Finanzas"
        description="Ingresos, gastos y balance interno de Fleeca Security."
        action={
          <>
            <a href="/api/finanzas?formato=csv" download><Button variant="ghost"><Download size={14} /> Exportar CSV</Button></a>
            {canManage && <Button onClick={() => setForm("new")}><Plus size={16} /> Nuevo movimiento</Button>}
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard title="Ingresos" value={fmtMoney(income)} detail={month ? `Mes ${month}` : "Total registrado"} icon={TrendingUp} />
        <StatCard title="Gastos" value={fmtMoney(expense)} detail={month ? `Mes ${month}` : "Total registrado"} icon={TrendingDown} tone="rose" />
        <StatCard title="Balance" value={fmtMoney(income - expense)} detail="Ingresos menos gastos" icon={CircleDollarSign} tone={income - expense >= 0 ? "blue" : "amber"} />
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <Panel className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <h3 className="text-sm font-bold">Movimientos</h3>
              <p className="mt-1 text-xs text-gray-500">{list.length} registros</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar..." aria-label="Buscar movimiento" className="h-9 w-40 rounded-lg border border-[#e7ece8] bg-transparent pl-8 pr-3 text-xs outline-none focus:border-[#087c45] dark:border-[#35473a]" />
              </div>
              <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Tipo" className="h-9 rounded-lg border border-[#e7ece8] bg-white px-2 text-xs dark:border-[#35473a] dark:bg-[#17231b]">
                <option value="">Todos</option>
                {Object.entries(TRANSACTION_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <select value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mes" className="h-9 rounded-lg border border-[#e7ece8] bg-white px-2 text-xs dark:border-[#35473a] dark:bg-[#17231b]">
                <option value="">Todos los meses</option>
                {months.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>
          {transactions.length === 0 ? (
            <EmptyState icon={Wallet} title="No hay movimientos registrados" />
          ) : (
            <Table head={["Concepto", "Categoría", "Tipo", "Importe", "Fecha", ...(canManage ? ["Acciones"] : [])]} minWidth={700}>
              {list.map((t) => (
                <tr key={t.id}>
                  <td className="px-5 py-3">
                    <b className="block text-xs">{t.concept}</b>
                    {(t.employeeName || t.notes) && <small className="block max-w-xs truncate text-[10px] text-gray-500">{[t.employeeName, t.notes].filter(Boolean).join(" · ")}</small>}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">{t.category}</td>
                  <td className="px-4 py-3"><Badge status={t.type}>{label(TRANSACTION_TYPES, t.type)}</Badge></td>
                  <td className={cx("px-4 py-3 text-xs font-bold", t.type === "ingreso" ? "text-emerald-600" : "text-rose-500")}>{t.type === "ingreso" ? "+" : "−"}{fmtMoney(t.amount)}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{fmtDate(t.date)}</td>
                  {canManage && (
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <IconButton title="Editar" onClick={() => setForm(t)}><Pencil size={15} /></IconButton>
                        <IconButton title="Eliminar" tone="danger" onClick={() => remove(t)} disabled={pending}><Trash2 size={15} /></IconButton>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </Table>
          )}
        </Panel>
        <Panel className="h-fit p-5">
          <h3 className="text-sm font-bold">Gastos por categoría</h3>
          <p className="mt-1 text-xs text-gray-500">Según los filtros aplicados.</p>
          {byCategory.length === 0 ? (
            <p className="py-6 text-center text-xs text-gray-400">Sin gastos.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {byCategory.map(([cat, amount]) => (
                <div key={cat}>
                  <div className="flex justify-between text-xs"><span>{cat}</span><b>{fmtMoney(amount)}</b></div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-[#2a3a2e]">
                    <div className="h-full rounded-full bg-[#159653]" style={{ width: `${(amount / expense) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
      {form && <TxForm tx={form === "new" ? null : form} employees={employees} onClose={() => setForm(null)} />}
    </div>
  );
}

function TxForm({ tx, employees, onClose }: { tx: Tx | null; employees: { id: string; fullName: string }[]; onClose: () => void }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [f, setF] = useState({ type: tx?.type ?? "ingreso", concept: tx?.concept ?? "", category: tx?.category ?? TRANSACTION_CATEGORIES[0], amount: tx ? String(tx.amount) : "", date: tx?.date ?? todayISO(), notes: tx?.notes ?? "", employeeId: tx?.employeeId ?? "" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = { ...f, amount: Number(f.amount) };
    const r = await run(() => (tx ? api(`/api/finanzas/${tx.id}`, { method: "PATCH", body }) : api("/api/finanzas", { body })), tx ? "Movimiento actualizado." : "Movimiento registrado.");
    if (r) {
      onClose();
      router.refresh();
    }
  };
  return (
    <Modal open onClose={onClose} title={tx ? "Editar movimiento" : "Nuevo movimiento"}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Select label="Tipo" value={f.type} onChange={set("type")}>
            {Object.entries(TRANSACTION_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Select label="Categoría" value={f.category} onChange={set("category")}>
            {[...new Set([...TRANSACTION_CATEGORIES, f.category])].map((c) => <option key={c}>{c}</option>)}
          </Select>
          <Input className="md:col-span-2" label="Concepto" required maxLength={120} value={f.concept} onChange={set("concept")} />
          <Input label="Importe ($)" type="number" min={1} step={1} required value={f.amount} onChange={set("amount")} />
          <Input label="Fecha" type="date" required value={f.date} onChange={set("date")} />
          <Select className="md:col-span-2" label="Empleado relacionado" value={f.employeeId} onChange={set("employeeId")} hint="Opcional">
            <option value="">Ninguno</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
          </Select>
        </div>
        <TextArea label="Notas" maxLength={2000} value={f.notes} onChange={set("notes")} rows={2} />
        <FormActions onCancel={onClose} loading={pending} />
      </form>
    </Modal>
  );
}
