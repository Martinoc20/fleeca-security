"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ClipboardCopy, Pencil, Trash2, UserCheck, ImageOff } from "lucide-react";
import { EMPLOYEE_STATUS, IMAGE_MIME, MAX_PHOTO_BYTES, label } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { api, Modal, useAction, useFeedback } from "@/views/components/fleeca/feedback";
import { EmployeeFormModal, type RankOption } from "@/views/components/fleeca/employee-form";
import { Button } from "@/views/components/fleeca/ui";
import { QuickChange } from "@/views/personal/personal-client";

type Emp = { id: string; fullName: string; discordUsername: string; rankId: number; rankName: string; status: string; joinedAt: string; badgeNumber: string; phone: string; notes: string; hasPhoto: boolean };

export function ProfileActions({ employee, ranks, assignableRankIds, perms }: {
  employee: Emp; ranks: RankOption[]; assignableRankIds: number[];
  perms: { edit: boolean; rank: boolean; status: boolean; remove: boolean; photo: boolean; template: boolean };
}) {
  const router = useRouter();
  const { confirm, toast } = useFeedback();
  const { run, pending } = useAction();
  const [edit, setEdit] = useState(false);
  const [quick, setQuick] = useState(false);
  const [template, setTemplate] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    if (!(IMAGE_MIME as readonly string[]).includes(file.type)) return toast("Formato no permitido (PNG, JPG, WEBP o GIF).", "error");
    if (file.size > MAX_PHOTO_BYTES) return toast("La imagen supera 2 MB.", "error");
    const form = new FormData();
    form.append("file", file);
    const r = await run(() => api(`/api/empleados/${employee.id}/foto`, { form }), "Fotografía actualizada.");
    if (r) router.refresh();
  };

  const remove = async () => {
    const ok = await confirm({ title: "Eliminar empleado", message: `Se eliminará la ficha de ${employee.fullName}. Esta acción no se puede deshacer.`, confirmLabel: "Eliminar", danger: true });
    if (!ok) return;
    const r = await run(() => api(`/api/empleados/${employee.id}`, { method: "DELETE" }), "Empleado eliminado.");
    if (r) router.push("/personal");
  };

  const templateText = [
    "**ALTA DE PERSONAL — FLEECA SECURITY**",
    `Nombre: ${employee.fullName}`,
    `Discord: @${employee.discordUsername}`,
    `Rango: ${employee.rankName}`,
    `Placa: ${employee.badgeNumber || "Pendiente"}`,
    `Teléfono IC: ${employee.phone || "—"}`,
    `Fecha de ingreso: ${fmtDate(employee.joinedAt)}`,
    `Estado: ${label(EMPLOYEE_STATUS, employee.status)}`,
  ].join("\n");

  const anyAction = perms.edit || perms.rank || perms.status || perms.remove || perms.photo || perms.template;
  if (!anyAction) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {perms.photo && (
        <>
          <input ref={fileRef} type="file" accept={IMAGE_MIME.join(",")} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
          <Button variant="ghost" loading={pending} onClick={() => fileRef.current?.click()}><Camera size={14} /> Fotografía</Button>
          {employee.hasPhoto && (
            <Button variant="ghost" disabled={pending} onClick={async () => { const r = await run(() => api(`/api/empleados/${employee.id}/foto`, { method: "DELETE" }), "Fotografía eliminada."); if (r) router.refresh(); }}>
              <ImageOff size={14} />
            </Button>
          )}
        </>
      )}
      {perms.template && <Button variant="ghost" onClick={() => setTemplate(true)}><ClipboardCopy size={14} /> Plantilla de alta</Button>}
      {(perms.rank || perms.status) && <Button variant="ghost" onClick={() => setQuick(true)}><UserCheck size={14} /> Rango / estado</Button>}
      {perms.edit && <Button onClick={() => setEdit(true)}><Pencil size={14} /> Editar</Button>}
      {perms.remove && <Button variant="danger" onClick={remove} disabled={pending}><Trash2 size={14} /></Button>}

      {edit && (
        <EmployeeFormModal
          open
          onClose={() => setEdit(false)}
          initial={{ ...employee }}
          ranks={ranks}
          assignableRankIds={assignableRankIds}
          canEditInfo={perms.edit}
          canChangeRank={perms.rank}
          canChangeStatus={perms.status}
        />
      )}
      {quick && <QuickChange emp={employee} ranks={ranks} assignableRankIds={assignableRankIds} canRank={perms.rank} canStatus={perms.status} onClose={() => setQuick(false)} />}
      <Modal open={template} onClose={() => setTemplate(false)} title="Plantilla de alta" description="Texto listo para publicar en Discord.">
        <pre className="whitespace-pre-wrap rounded-xl bg-[#f8faf8] p-4 font-mono text-xs leading-6 dark:bg-[#202e24]">{templateText}</pre>
        <div className="mt-4 flex justify-end">
          <Button onClick={async () => { await navigator.clipboard.writeText(templateText); toast("Plantilla copiada al portapapeles."); }}><ClipboardCopy size={14} /> Copiar</Button>
        </div>
      </Modal>
    </div>
  );
}
