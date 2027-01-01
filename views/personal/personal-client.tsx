"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Users, UserCheck, Clock3, UserPlus, Search, Eye, Pencil, Trash2, Plus, Check, X, Ban, RotateCcw, Link2, Unlink, UserMinus } from "lucide-react";
import { ACCOUNT_STATUS, EMPLOYEE_STATUS, label } from "@/lib/constants";
import { fmtDate, fmtDateTime, todayISO } from "@/lib/format";
import { api, FormActions, Modal, useAction, useFeedback } from "@/views/components/fleeca/feedback";
import { EmployeeFormModal, emptyEmployee, type EmployeeFormValues, type RankOption } from "@/views/components/fleeca/employee-form";
import { Avatar, Badge, Button, EmptyState, IconButton, Input, PageHeader, Panel, Select, StatCard, Table, TextArea, cx } from "@/views/components/fleeca/ui";

type Emp = {
  id: string; fullName: string; discordUsername: string; badgeNumber: string | null; status: string; joinedAt: string;
  rankId: number; rankName: string; rankPosition: number; photoFileId: string | null; accountUsername: string | null; manageable: boolean;
};
type Account = {
  id: string; username: string | null; name: string; accountStatus: string; isSuperAdmin: boolean; createdAt: string; reviewNote: string | null;
  employeeId: string | null; employeeName: string | null; rankName: string | null; isSelf: boolean;
};
type Unlinked = { id: string; fullName: string; discordUsername: string; rankName: string };
type Perms = { create: boolean; edit: boolean; remove: boolean; rank: boolean; status: boolean; accounts: boolean };

export function PersonalClient({ employees, ranks, assignableRankIds, accounts, unlinkedEmployees, perms }: {
  employees: Emp[]; ranks: RankOption[]; assignableRankIds: number[]; accounts: Account[]; unlinkedEmployees: Unlinked[]; perms: Perms;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState<"directorio" | "cuentas">(params.get("tab") === "cuentas" && perms.accounts ? "cuentas" : "directorio");
  const [modal, setModal] = useState<{ kind: "form"; initial: EmployeeFormValues } | null>(null);

  useEffect(() => {
    if (params.get("nuevo") === "1" && perms.create) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setModal({ kind: "form", initial: emptyEmployee() });
      router.replace("/personal");
    }
  }, [params, perms.create, router]);

  const pendingAccounts = accounts.filter((a) => a.accountStatus === "pendiente").length;
  const unlinkedAccounts = accounts.filter((a) => a.accountStatus === "aprobada" && !a.employeeId).map((a) => ({ id: a.id, username: a.username, name: a.name }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Gestión de personal"
        description="Empleados, rangos, estados laborales y cuentas de acceso."
        action={perms.create && <Button onClick={() => setModal({ kind: "form", initial: emptyEmployee() })}><Plus size={16} /> Nuevo empleado</Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total empleados" value={employees.length} detail="Registrados" icon={Users} />
        <StatCard title="Activos" value={employees.filter((e) => e.status === "activo").length} detail="En servicio" icon={UserCheck} tone="blue" />
        <StatCard title="En ausencia" value={employees.filter((e) => e.status === "ausencia").length} detail="Temporalmente ausentes" icon={Clock3} tone="amber" />
        <StatCard title="Baja de actividad" value={employees.filter((e) => e.status === "baja_actividad").length} detail="Inactivos" icon={UserMinus} tone="violet" />
      </div>

      {perms.accounts && (
        <div className="flex gap-1 rounded-xl border border-[#e7ece8] bg-white p-1 dark:border-[#35473a] dark:bg-[#17231b] sm:w-fit">
          {(["directorio", "cuentas"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={cx("flex-1 rounded-lg px-4 py-2 text-xs font-semibold transition sm:flex-none", tab === t ? "bg-[#087c45] text-white" : "text-gray-500 hover:bg-gray-50 dark:hover:bg-[#243329]")}>
              {t === "directorio" ? "Directorio" : "Cuentas"}
              {t === "cuentas" && pendingAccounts > 0 && <span className="ml-2 rounded-full bg-amber-400 px-1.5 text-[10px] text-amber-950">{pendingAccounts}</span>}
            </button>
          ))}
        </div>
      )}

      {tab === "directorio" ? (
        <Directory employees={employees} ranks={ranks} assignableRankIds={assignableRankIds} perms={perms} onEdit={(initial) => setModal({ kind: "form", initial })} />
      ) : (
        <Accounts accounts={accounts} unlinkedEmployees={unlinkedEmployees} ranks={ranks} assignableRankIds={assignableRankIds} canCreate={perms.create} />
      )}

      {modal && (
        <EmployeeFormModal
          open
          onClose={() => setModal(null)}
          initial={modal.initial}
          ranks={ranks}
          assignableRankIds={assignableRankIds}
          canEditInfo={perms.edit || !modal.initial.id}
          canChangeRank={perms.rank || !modal.initial.id}
          canChangeStatus={perms.status || !modal.initial.id}
          unlinkedAccounts={perms.accounts ? unlinkedAccounts : undefined}
        />
      )}
    </div>
  );
}

function Directory({ employees, ranks, assignableRankIds, perms, onEdit }: { employees: Emp[]; ranks: RankOption[]; assignableRankIds: number[]; perms: Perms; onEdit: (v: EmployeeFormValues) => void }) {
  const router = useRouter();
  const { confirm } = useFeedback();
  const { run, pending } = useAction();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [rank, setRank] = useState("");
  const [quick, setQuick] = useState<Emp | null>(null);

  const filtered = useMemo(
    () =>
      employees.filter(
        (e) =>
          `${e.fullName} ${e.discordUsername} ${e.badgeNumber ?? ""} ${e.rankName}`.toLowerCase().includes(query.toLowerCase()) &&
          (!status || e.status === status) &&
          (!rank || String(e.rankId) === rank),
      ),
    [employees, query, status, rank],
  );

  const remove = async (e: Emp) => {
    const ok = await confirm({ title: "Eliminar empleado", message: `Se eliminará la ficha de ${e.fullName}, sus solicitudes y asignaciones. Los antecedentes disciplinarios y la auditoría se conservan. Esta acción no se puede deshacer.`, confirmLabel: "Eliminar", danger: true });
    if (!ok) return;
    const r = await run(() => api(`/api/empleados/${e.id}`, { method: "DELETE" }), "Empleado eliminado.");
    if (r) router.refresh();
  };

  const editValues = async (e: Emp) => {
    const data = await run(() => api<{ employee: { notes: string | null; phone: string | null } }>(`/api/empleados/${e.id}`));
    if (!data) return;
    onEdit({ id: e.id, fullName: e.fullName, discordUsername: e.discordUsername, rankId: e.rankId, status: e.status, joinedAt: e.joinedAt, badgeNumber: e.badgeNumber ?? "", phone: data.employee.phone ?? "", notes: data.employee.notes ?? "" });
  };

  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h3 className="text-sm font-bold">Directorio de empleados</h3>
          <p className="mt-1 text-xs text-gray-500">{filtered.length} de {employees.length} empleados</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar empleado..." aria-label="Buscar empleado" className="h-9 w-52 rounded-lg border border-[#e7ece8] bg-transparent pl-8 pr-3 text-xs outline-none focus:border-[#087c45] dark:border-[#35473a]" />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filtrar por estado" className="h-9 rounded-lg border border-[#e7ece8] bg-white px-2 text-xs dark:border-[#35473a] dark:bg-[#17231b]">
            <option value="">Todos los estados</option>
            {Object.entries(EMPLOYEE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select value={rank} onChange={(e) => setRank(e.target.value)} aria-label="Filtrar por rango" className="h-9 rounded-lg border border-[#e7ece8] bg-white px-2 text-xs dark:border-[#35473a] dark:bg-[#17231b]">
            <option value="">Todos los rangos</option>
            {ranks.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
      </div>
      {employees.length === 0 ? (
        <EmptyState icon={Users} title="No hay empleados registrados" description={perms.create ? "Registra la primera ficha con el botón «Nuevo empleado»." : undefined} />
      ) : (
        <Table head={["Empleado", "Rango", "Estado", "Ingreso", "Cuenta", "Acciones"]} minWidth={820}>
          {filtered.map((e) => (
            <tr key={e.id} className="hover:bg-[#fbfdfb] dark:hover:bg-[#1d2b21]">
              <td className="px-5 py-3">
                <Link href={`/personal/${e.id}`} className="flex items-center gap-3">
                  <Avatar name={e.fullName} fileId={e.photoFileId} />
                  <span>
                    <b className="block text-xs">{e.fullName}</b>
                    <small className="text-[10px] text-gray-500">@{e.discordUsername}{e.badgeNumber ? ` · Placa ${e.badgeNumber}` : ""}</small>
                  </span>
                </Link>
              </td>
              <td className="px-4 py-3 text-xs">{e.rankName}</td>
              <td className="px-4 py-3"><Badge status={e.status}>{label(EMPLOYEE_STATUS, e.status)}</Badge></td>
              <td className="px-4 py-3 text-xs text-gray-500">{fmtDate(e.joinedAt)}</td>
              <td className="px-4 py-3 text-xs">{e.accountUsername ? <span className="text-emerald-600 dark:text-emerald-400">@{e.accountUsername}</span> : <span className="text-gray-400">Sin vincular</span>}</td>
              <td className="px-4 py-3">
                <div className="flex gap-1">
                  <Link href={`/personal/${e.id}`}><IconButton title="Ver perfil"><Eye size={15} /></IconButton></Link>
                  {e.manageable && (perms.rank || perms.status) && <IconButton title="Cambiar rango o estado" onClick={() => setQuick(e)}><UserCheck size={15} /></IconButton>}
                  {e.manageable && perms.edit && <IconButton title="Editar" onClick={() => editValues(e)} disabled={pending}><Pencil size={15} /></IconButton>}
                  {e.manageable && perms.remove && <IconButton title="Eliminar" tone="danger" onClick={() => remove(e)} disabled={pending}><Trash2 size={15} /></IconButton>}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {employees.length > 0 && filtered.length === 0 && <p className="p-8 text-center text-xs text-gray-400">No se encontraron empleados con esos filtros.</p>}
      {quick && <QuickChange emp={quick} ranks={ranks} assignableRankIds={assignableRankIds} canRank={perms.rank} canStatus={perms.status} onClose={() => setQuick(null)} />}
    </Panel>
  );
}

export function QuickChange({ emp, ranks, assignableRankIds, canRank, canStatus, onClose }: { emp: { id: string; fullName: string; rankId: number; status: string }; ranks: RankOption[]; assignableRankIds: number[]; canRank: boolean; canStatus: boolean; onClose: () => void }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [rankId, setRankId] = useState(emp.rankId);
  const [status, setStatus] = useState(emp.status);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body: Record<string, unknown> = {};
    if (canRank && rankId !== emp.rankId) body.rankId = rankId;
    if (canStatus && status !== emp.status) body.status = status;
    if (!Object.keys(body).length) return onClose();
    const r = await run(() => api(`/api/empleados/${emp.id}`, { method: "PATCH", body }), "Cambios guardados.");
    if (r) {
      onClose();
      router.refresh();
    }
  };
  return (
    <Modal open onClose={onClose} title="Rango y estado" description={emp.fullName} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <Select label="Rango" value={rankId} onChange={(e) => setRankId(Number(e.target.value))} disabled={!canRank}>
          {ranks.map((r) => <option key={r.id} value={r.id} disabled={!assignableRankIds.includes(r.id) && r.id !== emp.rankId}>{r.name}</option>)}
        </Select>
        <Select label="Estado laboral" value={status} onChange={(e) => setStatus(e.target.value)} disabled={!canStatus}>
          {Object.entries(EMPLOYEE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <p className="text-[11px] text-gray-500">Un cambio manual de estado deja de depender de las solicitudes aprobadas.</p>
        <FormActions onCancel={onClose} loading={pending} />
      </form>
    </Modal>
  );
}

function Accounts({ accounts, unlinkedEmployees, ranks, assignableRankIds, canCreate }: { accounts: Account[]; unlinkedEmployees: Unlinked[]; ranks: RankOption[]; assignableRankIds: number[]; canCreate: boolean }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const { confirm } = useFeedback();
  const [filter, setFilter] = useState("pendiente");
  const [approve, setApprove] = useState<Account | null>(null);
  const [noteFor, setNoteFor] = useState<{ acc: Account; action: "rechazar" | "suspender" } | null>(null);
  const [linkFor, setLinkFor] = useState<Account | null>(null);
  const list = accounts.filter((a) => !filter || a.accountStatus === filter);

  const act = async (acc: Account, body: Record<string, unknown>, msg: string) => {
    const r = await run(() => api(`/api/cuentas/${acc.id}`, { method: "PATCH", body }), msg);
    if (r) router.refresh();
    return r;
  };

  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h3 className="text-sm font-bold">Cuentas de acceso</h3>
          <p className="mt-1 text-xs text-gray-500">Aprueba, rechaza o suspende cuentas y vincúlalas a fichas de empleado.</p>
        </div>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrar cuentas" className="h-9 rounded-lg border border-[#e7ece8] bg-white px-2 text-xs dark:border-[#35473a] dark:bg-[#17231b]">
          <option value="">Todas</option>
          {Object.entries(ACCOUNT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {list.length === 0 ? (
        <EmptyState icon={UserPlus} title={filter === "pendiente" ? "No hay solicitudes de cuenta pendientes" : "No hay cuentas en este estado"} />
      ) : (
        <Table head={["Usuario", "Estado", "Ficha vinculada", "Registro", "Acciones"]} minWidth={860}>
          {list.map((a) => (
            <tr key={a.id}>
              <td className="px-5 py-3">
                <b className="block text-xs">{a.name}</b>
                <small className="text-[10px] text-gray-500">@{a.username}{a.isSuperAdmin ? " · Administrador principal" : ""}</small>
                {a.reviewNote && <small className="mt-1 block max-w-xs truncate text-[10px] text-gray-400" title={a.reviewNote}>Nota: {a.reviewNote}</small>}
              </td>
              <td className="px-4 py-3"><Badge status={a.accountStatus}>{label(ACCOUNT_STATUS, a.accountStatus)}</Badge></td>
              <td className="px-4 py-3 text-xs">{a.employeeId ? <Link className="hover:underline" href={`/personal/${a.employeeId}`}>{a.employeeName} · {a.rankName}</Link> : <span className="text-gray-400">—</span>}</td>
              <td className="px-4 py-3 text-xs text-gray-500">{fmtDateTime(a.createdAt)}</td>
              <td className="px-4 py-3">
                {a.isSelf ? <span className="text-[10px] text-gray-400">Tu cuenta</span> : (
                  <div className="flex flex-wrap gap-1">
                    {a.accountStatus === "pendiente" && (
                      <>
                        <Button size="sm" onClick={() => setApprove(a)}><Check size={13} /> Aprobar</Button>
                        <Button size="sm" variant="ghost" onClick={() => setNoteFor({ acc: a, action: "rechazar" })}><X size={13} /> Rechazar</Button>
                      </>
                    )}
                    {a.accountStatus === "aprobada" && (
                      <>
                        {a.employeeId ? (
                          <IconButton title="Desvincular ficha" disabled={pending} onClick={async () => (await confirm({ title: "Desvincular cuenta", message: `La cuenta @${a.username} dejará de estar vinculada a ${a.employeeName} y perderá los permisos de su rango.`, confirmLabel: "Desvincular", danger: true })) && act(a, { action: "desvincular" }, "Cuenta desvinculada.")}><Unlink size={15} /></IconButton>
                        ) : (
                          <IconButton title="Vincular a ficha" onClick={() => setLinkFor(a)}><Link2 size={15} /></IconButton>
                        )}
                        <IconButton title="Suspender" tone="danger" onClick={() => setNoteFor({ acc: a, action: "suspender" })}><Ban size={15} /></IconButton>
                      </>
                    )}
                    {(a.accountStatus === "suspendida" || a.accountStatus === "rechazada") && (
                      <Button size="sm" variant="ghost" loading={pending} onClick={() => act(a, { action: "reactivar" }, "Cuenta reactivada.")}><RotateCcw size={13} /> Reactivar</Button>
                    )}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      {approve && <ApproveModal acc={approve} unlinked={unlinkedEmployees} ranks={ranks} assignableRankIds={assignableRankIds} canCreate={canCreate} onClose={() => setApprove(null)} />}
      {noteFor && <NoteModal title={noteFor.action === "rechazar" ? "Rechazar solicitud" : "Suspender cuenta"} description={`@${noteFor.acc.username} · se cerrarán sus sesiones activas.`} danger onClose={() => setNoteFor(null)} onSubmit={async (note) => (await act(noteFor.acc, { action: noteFor.action, note }, noteFor.action === "rechazar" ? "Solicitud rechazada." : "Cuenta suspendida.")) && setNoteFor(null)} loading={pending} />}
      {linkFor && <LinkModal acc={linkFor} unlinked={unlinkedEmployees} onClose={() => setLinkFor(null)} />}
    </Panel>
  );
}

export function NoteModal({ title, description, onClose, onSubmit, loading, danger, required }: { title: string; description?: string; onClose: () => void; onSubmit: (note: string) => void; loading: boolean; danger?: boolean; required?: boolean }) {
  const [note, setNote] = useState("");
  return (
    <Modal open onClose={onClose} title={title} description={description} size="sm">
      <form onSubmit={(e) => { e.preventDefault(); onSubmit(note); }} className="space-y-4">
        <TextArea label="Observación" required={required} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Motivo o comentario (opcional)" />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant={danger ? "danger" : "primary"} loading={loading}>Confirmar</Button>
        </div>
      </form>
    </Modal>
  );
}

function ApproveModal({ acc, unlinked, ranks, assignableRankIds, canCreate, onClose }: { acc: Account; unlinked: Unlinked[]; ranks: RankOption[]; assignableRankIds: number[]; canCreate: boolean; onClose: () => void }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const match = unlinked.find((u) => u.discordUsername === acc.username);
  const [mode, setMode] = useState<"vincular" | "crear" | "ninguno">(match ? "vincular" : canCreate ? "crear" : "ninguno");
  const [employeeId, setEmployeeId] = useState(match?.id ?? "");
  const [fullName, setFullName] = useState(acc.name);
  const [rankId, setRankId] = useState<number | "">(ranks.filter((r) => assignableRankIds.includes(r.id)).at(-1)?.id ?? "");
  const [joinedAt, setJoinedAt] = useState(todayISO());
  const [note, setNote] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body: Record<string, unknown> = { action: "aprobar", note };
    if (mode === "vincular") body.employeeId = employeeId;
    if (mode === "crear") body.createEmployee = { fullName, rankId, joinedAt };
    const r = await run(() => api(`/api/cuentas/${acc.id}`, { method: "PATCH", body }), "Cuenta aprobada.");
    if (r) {
      onClose();
      router.refresh();
    }
  };

  return (
    <Modal open onClose={onClose} title="Aprobar cuenta" description={`${acc.name} (@${acc.username})`}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-2">
          {[
            { k: "vincular" as const, t: "Vincular con una ficha existente", d: match ? `Coincidencia encontrada: ${match.fullName}` : "Selecciona una ficha sin cuenta.", show: unlinked.length > 0 },
            { k: "crear" as const, t: "Crear su ficha de empleado", d: "Se crea con su usuario de Discord; si ya existiera, se vincula sin duplicar.", show: canCreate },
            { k: "ninguno" as const, t: "Aprobar sin vincular", d: "Podrá entrar, pero sin permisos de rango hasta que se vincule.", show: true },
          ].filter((o) => o.show).map((o) => (
            <label key={o.k} className={cx("flex cursor-pointer gap-3 rounded-xl border p-3", mode === o.k ? "border-[#087c45] bg-[#f3faf5] dark:bg-[#1d3928]" : "border-[#e7ece8] dark:border-[#35473a]")}>
              <input type="radio" name="mode" checked={mode === o.k} onChange={() => setMode(o.k)} className="mt-0.5 accent-[#087c45]" />
              <span><b className="block text-xs">{o.t}</b><span className="text-[11px] text-gray-500">{o.d}</span></span>
            </label>
          ))}
        </div>
        {mode === "vincular" && (
          <Select label="Ficha de empleado" required value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
            <option value="">Seleccionar</option>
            {unlinked.map((u) => <option key={u.id} value={u.id}>{u.fullName} · @{u.discordUsername} · {u.rankName}</option>)}
          </Select>
        )}
        {mode === "crear" && (
          <div className="grid gap-4 md:grid-cols-2">
            <Input className="md:col-span-2" label="Nombre completo (IC)" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Select label="Rango inicial" required value={String(rankId)} onChange={(e) => setRankId(Number(e.target.value) || "")}>
              <option value="">Seleccionar</option>
              {ranks.filter((r) => assignableRankIds.includes(r.id)).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
            <Input label="Fecha de ingreso" type="date" required value={joinedAt} onChange={(e) => setJoinedAt(e.target.value)} />
          </div>
        )}
        <TextArea label="Observación" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} />
        <FormActions onCancel={onClose} loading={pending} submitLabel="Aprobar" />
      </form>
    </Modal>
  );
}

function LinkModal({ acc, unlinked, onClose }: { acc: Account; unlinked: Unlinked[]; onClose: () => void }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [employeeId, setEmployeeId] = useState(unlinked.find((u) => u.discordUsername === acc.username)?.id ?? "");
  return (
    <Modal open onClose={onClose} title="Vincular cuenta" description={`@${acc.username}`} size="sm">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await run(() => api(`/api/cuentas/${acc.id}`, { method: "PATCH", body: { action: "vincular", employeeId } }), "Cuenta vinculada.");
          if (r) { onClose(); router.refresh(); }
        }}
        className="space-y-4"
      >
        {unlinked.length === 0 ? (
          <p className="text-xs text-gray-500">No hay fichas sin cuenta. Registra primero al empleado en el directorio.</p>
        ) : (
          <Select label="Ficha de empleado" required value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
            <option value="">Seleccionar</option>
            {unlinked.map((u) => <option key={u.id} value={u.id}>{u.fullName} · @{u.discordUsername} · {u.rankName}</option>)}
          </Select>
        )}
        <FormActions onCancel={onClose} loading={pending} submitLabel="Vincular" />
      </form>
    </Modal>
  );
}
