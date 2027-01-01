"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut, MonitorSmartphone, UserRound } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { EMPLOYEE_STATUS, label } from "@/lib/constants";
import { useFeedback } from "@/views/components/fleeca/feedback";
import { Avatar, Badge, Button, InfoItem, Input, PageHeader, Panel, SectionHeading } from "@/views/components/fleeca/ui";

export function ProfileClient({ username, name, isSuperAdmin, employee, permissionCount }: {
  username: string; name: string; isSuperAdmin: boolean; permissionCount: number;
  employee: { id: string; fullName: string; rankName: string; status: string; photoFileId: string | null } | null;
}) {
  const router = useRouter();
  const { toast, confirm } = useFeedback();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [revokeOthers, setRevokeOthers] = useState(true);
  const [saving, setSaving] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (next.length < 8) return toast("La nueva contraseña debe tener al menos 8 caracteres.", "error");
    if (next !== repeat) return toast("Las contraseñas no coinciden.", "error");
    setSaving(true);
    const { error } = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: revokeOthers });
    setSaving(false);
    if (error) return toast(error.code === "INVALID_PASSWORD" ? "La contraseña actual no es correcta." : error.message || "No se pudo cambiar la contraseña.", "error");
    setCurrent(""); setNext(""); setRepeat("");
    toast("Contraseña actualizada.");
  };

  const revoke = async () => {
    if (!(await confirm({ title: "Cerrar otras sesiones", message: "Se cerrará la sesión en todos los demás dispositivos. Esta sesión seguirá abierta." }))) return;
    setRevoking(true);
    const { error } = await authClient.revokeOtherSessions();
    setRevoking(false);
    toast(error ? error.message || "No se pudieron cerrar las sesiones." : "Se cerraron las demás sesiones.", error ? "error" : "success");
  };

  const signOut = async () => {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Mi cuenta" description="Datos de acceso, seguridad y ficha vinculada." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel className="p-5">
          <SectionHeading title="Cuenta" />
          <div className="mb-4 flex items-center gap-4">
            <Avatar name={employee?.fullName ?? name} fileId={employee?.photoFileId} size={56} />
            <div>
              <p className="text-base font-bold">{employee?.fullName ?? name}</p>
              <p className="text-xs text-gray-500">@{username}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <InfoItem label="Usuario (nombre de Discord)">@{username}</InfoItem>
            <InfoItem label="Tipo de cuenta">{isSuperAdmin ? "Administrador principal" : "Empleado"}</InfoItem>
            <InfoItem label="Rango">{employee?.rankName ?? "Sin ficha vinculada"}</InfoItem>
            <InfoItem label="Estado laboral">{employee ? <Badge status={employee.status}>{label(EMPLOYEE_STATUS, employee.status)}</Badge> : "—"}</InfoItem>
            <InfoItem label="Permisos activos">{permissionCount}</InfoItem>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {employee && <Link href={`/personal/${employee.id}`}><Button variant="ghost"><UserRound size={14} /> Ver mi ficha</Button></Link>}
            <Button variant="ghost" onClick={signOut}><LogOut size={14} /> Cerrar sesión</Button>
          </div>
          {!employee && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-[11px] text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">Tu cuenta no está vinculada a una ficha de empleado. La administración debe vincularla para que recibas los permisos de tu rango.</p>}
        </Panel>
        <div className="space-y-5">
          <Panel className="p-5">
            <SectionHeading title="Cambiar contraseña" />
            <form onSubmit={changePassword} className="space-y-4">
              <Input label="Contraseña actual" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
              <div className="grid gap-4 md:grid-cols-2">
                <Input label="Nueva contraseña" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={next} onChange={(e) => setNext(e.target.value)} />
                <Input label="Repetir nueva contraseña" type="password" autoComplete="new-password" required value={repeat} onChange={(e) => setRepeat(e.target.value)} />
              </div>
              <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                <input type="checkbox" className="accent-[#087c45]" checked={revokeOthers} onChange={(e) => setRevokeOthers(e.target.checked)} /> Cerrar la sesión en los demás dispositivos
              </label>
              <div className="flex justify-end"><Button type="submit" loading={saving}><KeyRound size={14} /> Actualizar contraseña</Button></div>
            </form>
          </Panel>
          <Panel className="p-5">
            <SectionHeading title="Sesiones" description="Si sospechas que alguien ha accedido a tu cuenta, cierra las demás sesiones y cambia la contraseña." />
            <Button variant="ghost" loading={revoking} onClick={revoke}><MonitorSmartphone size={14} /> Cerrar las demás sesiones</Button>
          </Panel>
        </div>
      </div>
    </div>
  );
}
