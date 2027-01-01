"use client";

import { useState } from "react";
import { GraduationCap, Save } from "lucide-react";
import { INSTRUCTOR_TYPES, type InstructorType } from "@/lib/constants";
import { api, useAction } from "@/views/components/fleeca/feedback";
import { Badge, Button, Panel, SectionHeading } from "@/views/components/fleeca/ui";

export function InstructorRoles({
  employeeId,
  initialTypes,
  canManage,
}: {
  employeeId: string;
  initialTypes: InstructorType[];
  canManage: boolean;
}) {
  const [selected, setSelected] = useState<InstructorType[]>(initialTypes);
  const { run, pending } = useAction();
  const options = Object.entries(INSTRUCTOR_TYPES) as [InstructorType, string][];
  const save = async () => {
    const result = await run(
      () => api(`/api/empleados/${employeeId}`, { method: "PATCH", body: { instructorTypes: selected } }),
      "Especialidades de instructor actualizadas.",
    );
    if (result) window.location.reload();
  };

  return (
    <Panel className="p-5">
      <SectionHeading
        title="Roles de instructor"
        description="Especialidades autorizadas para impartir formaciones en Fleeca Academy."
        action={canManage ? <Button size="sm" onClick={save} loading={pending}><Save size={14} /> Guardar</Button> : undefined}
      />
      {canManage ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map(([value, label]) => (
            <label key={value} className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#e7ece8] p-3 text-xs dark:border-[#35473a]">
              <input
                type="checkbox"
                checked={selected.includes(value)}
                onChange={(event) => setSelected((current) => event.target.checked ? [...current, value] : current.filter((item) => item !== value))}
                className="h-4 w-4 accent-[#087c45]"
              />
              <span className="font-semibold">{label}</span>
            </label>
          ))}
        </div>
      ) : selected.length ? (
        <div className="flex flex-wrap gap-2">{selected.map((type) => <Badge key={type} tone="green">{INSTRUCTOR_TYPES[type]}</Badge>)}</div>
      ) : (
        <div className="flex items-center gap-2 text-xs text-gray-400"><GraduationCap size={16} /> Esta persona no tiene especialidades de instructor asignadas.</div>
      )}
      {canManage && <p className="mt-3 text-[10px] text-gray-400">Puedes asignar varias especialidades a una misma persona.</p>}
    </Panel>
  );
}
