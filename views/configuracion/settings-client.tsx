"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Lock, Save, Settings2, ShieldCheck } from "lucide-react";
import { PERMISSION_GROUPS, PERMISSIONS, type Permission } from "@/lib/constants";
import { api, useAction } from "@/views/components/fleeca/feedback";
import { Button, PageHeader, Panel, SectionHeading, TextArea, Toggle, cx } from "@/views/components/fleeca/ui";

type Settings = { registrationOpen: boolean; applicationsOpen: boolean; loginNotice: string; applicationIntro: string };
type Rank = { id: number; name: string; position: number; editable: boolean; permissions: string[] };

export function SettingsClient({ settings, ranks }: { settings: Settings; ranks: Rank[] }) {
  const [tab, setTab] = useState<"general" | "permisos">("general");
  return (
    <div className="space-y-5">
      <PageHeader title="Configuración" description="Ajustes generales de la plataforma y permisos por rango." />
      <div className="flex w-fit gap-1 rounded-xl border border-[#e7ece8] bg-white p-1 dark:border-[#35473a] dark:bg-[#17231b]">
        {([["general", "General"], ["permisos", "Rangos y permisos"]] as const).map(([k, v]) => (
          <button key={k} onClick={() => setTab(k)} className={cx("rounded-lg px-4 py-2 text-xs font-semibold", tab === k ? "bg-[#087c45] text-white" : "text-gray-500 hover:bg-gray-50 dark:hover:bg-[#243329]")}>{v}</button>
        ))}
      </div>
      {tab === "general" ? <General initial={settings} /> : <PermissionMatrix ranks={ranks} />}
    </div>
  );
}

function General({ initial }: { initial: Settings }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [s, setS] = useState(initial);
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const r = await run(() => api("/api/configuracion", { method: "PUT", body: s }), "Configuración guardada.");
    if (r) router.refresh();
  };
  return (
    <form onSubmit={save} className="grid gap-5 xl:grid-cols-2">
      <Panel className="p-5">
        <SectionHeading title="Acceso" description="Registro de cuentas y formulario de ingreso." />
        <div className="space-y-3">
          <Toggle checked={s.registrationOpen} onChange={(v) => setS({ ...s, registrationOpen: v })} label="Permitir solicitudes de cuenta" description="Si se cierra, la página de registro deja de aceptar nuevas cuentas." />
          <Toggle checked={s.applicationsOpen} onChange={(v) => setS({ ...s, applicationsOpen: v })} label="Formulario público de ingreso abierto" description="Permite enviar solicitudes de ingreso desde /postulacion." />
        </div>
      </Panel>
      <Panel className="p-5">
        <SectionHeading title="Textos" description="Mensajes mostrados en las páginas públicas." />
        <div className="space-y-4">
          <TextArea label="Aviso en la pantalla de acceso" hint="Opcional" maxLength={500} rows={2} value={s.loginNotice} onChange={(e) => setS({ ...s, loginNotice: e.target.value })} />
          <TextArea label="Introducción del formulario de ingreso" hint="Opcional" maxLength={2000} rows={4} value={s.applicationIntro} onChange={(e) => setS({ ...s, applicationIntro: e.target.value })} />
        </div>
      </Panel>
      <div className="flex justify-end gap-2 xl:col-span-2">
        <Button variant="ghost" disabled={!dirty || pending} onClick={() => setS(initial)}>Descartar</Button>
        <Button type="submit" loading={pending} disabled={!dirty}><Save size={14} /> Guardar cambios</Button>
      </div>
    </form>
  );
}

function PermissionMatrix({ ranks }: { ranks: Rank[] }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [selected, setSelected] = useState(ranks.find((r) => r.editable)?.id ?? ranks[0]?.id);
  const rank = ranks.find((r) => r.id === selected);
  const [draft, setDraft] = useState<Record<number, string[]>>({});
  const current = rank ? (draft[rank.id] ?? rank.permissions) : [];
  const dirty = rank ? JSON.stringify([...current].sort()) !== JSON.stringify([...rank.permissions].sort()) : false;

  const toggle = (p: Permission) => {
    if (!rank) return;
    setDraft({ ...draft, [rank.id]: current.includes(p) ? current.filter((x) => x !== p) : [...current, p] });
  };
  const save = async () => {
    if (!rank) return;
    const r = await run(() => api("/api/configuracion/permisos", { method: "PUT", body: { rankId: rank.id, permissions: current } }), `Permisos de ${rank.name} actualizados.`);
    if (r) {
      discard(rank.id);
      router.refresh();
    }
  };
  const discard = (id: number) => setDraft((d) => Object.fromEntries(Object.entries(d).filter(([k]) => Number(k) !== id)));

  return (
    <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
      <Panel className="h-fit p-3">
        <p className="px-2 pb-2 pt-1 text-[10px] font-bold uppercase tracking-widest text-gray-400">Jerarquía</p>
        {ranks.map((r) => (
          <button key={r.id} onClick={() => setSelected(r.id)} className={cx("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs transition", selected === r.id ? "bg-[#eaf5ee] font-bold text-[#087c45] dark:bg-[#1d3928] dark:text-[#79d99e]" : "hover:bg-gray-50 dark:hover:bg-[#243329]")}>
            <span className="grid h-6 w-6 place-items-center rounded-lg bg-[#f2f5f3] text-[10px] font-bold text-gray-500 dark:bg-[#243329]">{r.position}</span>
            <span className="flex-1">{r.name}</span>
            {!r.editable && <Lock size={12} className="text-gray-400" />}
            {draft[r.id] && <span className="h-2 w-2 rounded-full bg-amber-400" title="Cambios sin guardar" />}
          </button>
        ))}
      </Panel>
      {rank && (
        <Panel className="p-5">
          <SectionHeading
            title={`Permisos de ${rank.name}`}
            description={rank.editable ? `${current.length} de ${Object.keys(PERMISSIONS).length} permisos activos.` : "Solo puedes modificar los permisos de rangos inferiores al tuyo."}
            action={
              rank.editable && (
                <>
                  <Button variant="ghost" size="sm" disabled={!dirty || pending} onClick={() => discard(rank.id)}>Descartar</Button>
                  <Button size="sm" loading={pending} disabled={!dirty} onClick={save}><ShieldCheck size={13} /> Guardar permisos</Button>
                </>
              )
            }
          />
          <div className="grid gap-4 xl:grid-cols-2">
            {PERMISSION_GROUPS.map((g) => (
              <div key={g.label} className="rounded-xl border border-[#edf0ee] p-4 dark:border-[#2b3b30]">
                <p className="mb-3 flex items-center gap-2 text-xs font-bold"><Settings2 size={13} className="text-[#087c45]" /> {g.label}</p>
                <div className="space-y-2">
                  {g.permissions.map((p) => {
                    const locked = !rank.editable || (rank.position === 1 && p === "configuracion.gestionar");
                    return (
                      <label key={p} className={cx("flex items-start gap-3 rounded-lg p-2 text-xs", locked ? "opacity-60" : "cursor-pointer hover:bg-gray-50 dark:hover:bg-[#243329]")}>
                        <input type="checkbox" className="mt-0.5 accent-[#087c45]" checked={current.includes(p)} disabled={locked} onChange={() => toggle(p)} />
                        <span>
                          <span className="block font-semibold">{PERMISSIONS[p]}</span>
                          <span className="font-mono text-[10px] text-gray-400">{p}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] leading-5 text-gray-500">Los cambios se aplican de inmediato a todas las cuentas vinculadas a empleados de este rango. Además de los permisos, las acciones sobre otros empleados exigen que su rango sea inferior al tuyo.</p>
        </Panel>
      )}
    </div>
  );
}
