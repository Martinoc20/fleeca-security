"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { EMPLOYEE_STATUS } from "@/lib/constants";
import { todayISO } from "@/lib/format";
import { api, FormActions, Modal, useFeedback } from "./feedback";
import { Input, Select, TextArea } from "./ui";

export type RankOption = { id: number; name: string; position: number };
export type EmployeeFormValues = {
  id?: string;
  fullName: string;
  discordUsername: string;
  rankId: number | "";
  status: string;
  joinedAt: string;
  badgeNumber: string;
  phone: string;
  notes: string;
  linkUserId?: string;
  candidateId?: string;
};

export const emptyEmployee = (): EmployeeFormValues => ({
  fullName: "",
  discordUsername: "",
  rankId: "",
  status: "activo",
  joinedAt: todayISO(),
  badgeNumber: "",
  phone: "",
  notes: "",
});

/**
 * Formulario de alta/edición. En edición solo envía los campos que el usuario puede cambiar;
 * el servidor vuelve a validar permisos y jerarquía.
 */
export function EmployeeFormModal({
  open,
  onClose,
  initial,
  ranks,
  assignableRankIds,
  canEditInfo,
  canChangeRank,
  canChangeStatus,
  unlinkedAccounts,
  title,
}: {
  open: boolean;
  onClose: () => void;
  initial: EmployeeFormValues;
  ranks: RankOption[];
  assignableRankIds: number[];
  canEditInfo: boolean;
  canChangeRank: boolean;
  canChangeStatus: boolean;
  unlinkedAccounts?: { id: string; username: string | null; name: string }[];
  title?: string;
}) {
  const router = useRouter();
  const { toast } = useFeedback();
  const [f, setF] = useState(initial);
  const [loading, setLoading] = useState(false);
  const isEdit = !!initial.id;
  const set = (k: keyof EmployeeFormValues) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isEdit) {
        const body: Record<string, unknown> = {};
        if (canEditInfo) Object.assign(body, { fullName: f.fullName, discordUsername: f.discordUsername.trim().toLowerCase(), joinedAt: f.joinedAt, badgeNumber: f.badgeNumber, phone: f.phone, notes: f.notes });
        if (canChangeRank && f.rankId !== initial.rankId) body.rankId = f.rankId;
        if (canChangeStatus && f.status !== initial.status) body.status = f.status;
        await api(`/api/empleados/${initial.id}`, { method: "PATCH", body });
        toast("Ficha actualizada.");
      } else {
        const res = await api<{ id: string; linked: boolean }>("/api/empleados", {
          body: { ...f, discordUsername: f.discordUsername.trim().toLowerCase(), linkUserId: f.linkUserId || null, candidateId: f.candidateId || null },
        });
        toast(res.linked ? "Empleado registrado y vinculado a su cuenta." : "Empleado registrado.");
        router.push(`/personal/${res.id}`);
      }
      onClose();
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : "No se pudo guardar.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={title ?? (isEdit ? "Editar empleado" : "Registrar empleado")} description="Los campos con * son obligatorios." size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Nombre completo (IC)" required maxLength={80} value={f.fullName} onChange={set("fullName")} disabled={isEdit && !canEditInfo} />
          <Input label="Usuario de Discord" required value={f.discordUsername} onChange={set("discordUsername")} placeholder="usuario" disabled={isEdit && !canEditInfo} hint="Único por empleado" />
          <Select label="Rango" required value={String(f.rankId)} onChange={(e) => setF({ ...f, rankId: Number(e.target.value) || "" })} disabled={isEdit && !canChangeRank}>
            <option value="">Seleccionar rango</option>
            {ranks.map((r) => (
              <option key={r.id} value={r.id} disabled={!assignableRankIds.includes(r.id) && r.id !== initial.rankId}>
                {r.name}
              </option>
            ))}
          </Select>
          <Select label="Estado laboral" value={f.status} onChange={set("status")} disabled={isEdit && !canChangeStatus}>
            {Object.entries(EMPLOYEE_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <Input label="Fecha de ingreso" type="date" required value={f.joinedAt} onChange={set("joinedAt")} disabled={isEdit && !canEditInfo} />
          <Input label="Nº de placa / identificador" maxLength={20} value={f.badgeNumber} onChange={set("badgeNumber")} disabled={isEdit && !canEditInfo} />
          <Input label="Teléfono IC" maxLength={30} value={f.phone} onChange={set("phone")} disabled={isEdit && !canEditInfo} />
          {!isEdit && unlinkedAccounts && unlinkedAccounts.length > 0 && (
            <Select label="Vincular con cuenta existente" value={f.linkUserId ?? ""} onChange={set("linkUserId")} hint="Opcional">
              <option value="">Automático (si coincide el usuario)</option>
              {unlinkedAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  @{a.username} · {a.name}
                </option>
              ))}
            </Select>
          )}
        </div>
        <TextArea label="Información adicional" maxLength={2000} value={f.notes} onChange={set("notes")} rows={3} disabled={isEdit && !canEditInfo} />
        {!isEdit && (
          <p className="rounded-xl bg-[#f8faf8] p-3 text-[11px] leading-5 text-gray-500 dark:bg-[#202e24]">
            Si ya existe una cuenta aprobada con el mismo usuario de Discord y tienes permiso para gestionar cuentas, se vinculará automáticamente. No se permiten dos fichas con el mismo usuario.
          </p>
        )}
        <FormActions onCancel={onClose} loading={loading} />
      </form>
    </Modal>
  );
}
