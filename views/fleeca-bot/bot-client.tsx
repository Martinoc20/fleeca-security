"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Bot, CheckCircle2, KeyRound, Plug, Send, XCircle, AlertTriangle } from "lucide-react";
import { fmtDateTime } from "@/lib/format";
import { api, useAction, useFeedback } from "@/views/components/fleeca/feedback";
import { Badge, Button, Input, PageHeader, Panel, SectionHeading, Toggle, cx } from "@/views/components/fleeca/ui";

type Settings = { enabled: boolean; guildId: string; channelId: string; notifyNotices: boolean; notifyRequests: boolean; notifyAccounts: boolean; notifyPersonnel: boolean; notifyOperations: boolean };
type Status = { lastCheckAt: string | null; lastCheckOk: boolean | null; lastCheckMessage: string | null; lastDeliveryAt: string | null; lastDeliveryError: string | null };

const EVENTS: { key: keyof Settings; label: string; description: string }[] = [
  { key: "notifyNotices", label: "Comunicados", description: "Aviso al publicar un comunicado." },
  { key: "notifyRequests", label: "Solicitudes de ausencia y baja", description: "Nuevas solicitudes y resoluciones." },
  { key: "notifyAccounts", label: "Cuentas", description: "Nuevos registros pendientes de aprobación." },
  { key: "notifyPersonnel", label: "Personal", description: "Altas, cambios de rango y bajas de empleados." },
  { key: "notifyOperations", label: "Operaciones", description: "Nuevas operaciones programadas." },
];

export function BotClient({ initial, status, tokenConfigured }: { initial: Settings; status: Status; tokenConfigured: boolean }) {
  const router = useRouter();
  const { toast } = useFeedback();
  const { run, pending } = useAction();
  const [s, setS] = useState(initial);
  const [testing, setTesting] = useState<"probar" | "mensaje" | null>(null);
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const r = await run(() => api("/api/bot", { method: "PUT", body: s }), "Configuración de Fleeca Bot guardada.");
    if (r) router.refresh();
  };

  const test = async (action: "probar" | "mensaje") => {
    if (dirty) return toast("Guarda los cambios antes de probar la conexión.", "info");
    setTesting(action);
    try {
      const r = await api<{ result: { ok: boolean; message: string } }>("/api/bot", { body: { action } });
      toast(r.result.message, r.result.ok ? "success" : "error");
      if (action === "mensaje" && r.result.ok) toast("Mensaje de prueba enviado al canal.");
    } catch (err) {
      toast(err instanceof Error ? err.message : "No se pudo completar la prueba.", "error");
    } finally {
      setTesting(null);
      router.refresh();
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Fleeca Bot" description="Integración con Discord para avisos automáticos de la plataforma." />
      <div className="grid gap-4 md:grid-cols-3">
        <Panel className="p-5">
          <div className="flex items-center gap-3">
            <div className={cx("rounded-xl p-2.5", tokenConfigured ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300" : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300")}><KeyRound size={19} /></div>
            <div>
              <p className="text-xs text-gray-500">Token del bot</p>
              <p className="text-sm font-bold">{tokenConfigured ? "Configurado en el servidor" : "No configurado"}</p>
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-5 text-gray-500">El token se define en la variable de entorno <code className="rounded bg-gray-100 px-1 dark:bg-[#243329]">DISCORD_BOT_TOKEN</code> y nunca se muestra ni se envía al navegador.</p>
        </Panel>
        <Panel className="p-5">
          <div className="flex items-center gap-3">
            <div className={cx("rounded-xl p-2.5", status.lastCheckOk ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300" : status.lastCheckOk === false ? "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300" : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300")}><Plug size={19} /></div>
            <div>
              <p className="text-xs text-gray-500">Última comprobación</p>
              <p className="text-sm font-bold">{status.lastCheckAt ? (status.lastCheckOk ? "Conexión correcta" : "Con errores") : "Sin comprobar"}</p>
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-5 text-gray-500">{status.lastCheckAt ? `${fmtDateTime(status.lastCheckAt)} · ${status.lastCheckMessage ?? ""}` : "Pulsa «Probar conexión» para verificarla contra Discord."}</p>
        </Panel>
        <Panel className="p-5">
          <div className="flex items-center gap-3">
            <div className={cx("rounded-xl p-2.5", status.lastDeliveryError ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300")}>{status.lastDeliveryError ? <AlertTriangle size={19} /> : <Send size={19} />}</div>
            <div>
              <p className="text-xs text-gray-500">Último envío</p>
              <p className="text-sm font-bold">{status.lastDeliveryAt ? fmtDateTime(status.lastDeliveryAt) : "Ninguno todavía"}</p>
            </div>
          </div>
          {status.lastDeliveryError && <p className="mt-3 text-[11px] leading-5 text-rose-600">Último error: {status.lastDeliveryError}</p>}
        </Panel>
      </div>

      <form onSubmit={save} className="grid gap-5 xl:grid-cols-2">
        <Panel className="p-5">
          <SectionHeading title="Conexión" description="Identificadores del servidor y del canal de avisos." action={<Badge status={initial.enabled ? "activo" : "borrador"}>{initial.enabled ? "Activo" : "Desactivado"}</Badge>} />
          <div className="space-y-4">
            <Toggle checked={s.enabled} onChange={(v) => setS({ ...s, enabled: v })} label="Integración activa" description="Si se desactiva, no se envía ningún mensaje a Discord." />
            <Input label="ID del servidor (guild)" inputMode="numeric" value={s.guildId} onChange={(e) => setS({ ...s, guildId: e.target.value })} placeholder="Ej. 123456789012345678" hint="Modo desarrollador → Copiar ID" />
            <Input label="ID del canal de avisos" inputMode="numeric" value={s.channelId} onChange={(e) => setS({ ...s, channelId: e.target.value })} placeholder="Ej. 123456789012345678" />
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" loading={testing === "probar"} disabled={!!testing || !tokenConfigured} onClick={() => test("probar")}><Plug size={14} /> Probar conexión</Button>
              <Button variant="ghost" loading={testing === "mensaje"} disabled={!!testing || !tokenConfigured || !initial.enabled} onClick={() => test("mensaje")}><Send size={14} /> Enviar mensaje de prueba</Button>
            </div>
            {!tokenConfigured && <p className="flex items-center gap-2 text-[11px] text-rose-600"><XCircle size={13} /> Configura DISCORD_BOT_TOKEN en el servidor (Vercel → Environment Variables) para poder probar.</p>}
          </div>
        </Panel>
        <Panel className="p-5">
          <SectionHeading title="Eventos notificados" description="Qué avisos se publican en el canal." />
          <div className="space-y-2">
            {EVENTS.map((ev) => (
              <Toggle key={ev.key} checked={s[ev.key] as boolean} onChange={(v) => setS({ ...s, [ev.key]: v })} label={ev.label} description={ev.description} />
            ))}
          </div>
        </Panel>
        <div className="flex items-center justify-end gap-2 xl:col-span-2">
          {dirty && <span className="text-[11px] text-amber-600">Hay cambios sin guardar</span>}
          <Button variant="ghost" disabled={!dirty || pending} onClick={() => setS(initial)}>Descartar</Button>
          <Button type="submit" loading={pending} disabled={!dirty}><Bot size={14} /> Guardar configuración</Button>
        </div>
      </form>
      <Panel className="flex items-start gap-3 p-5 text-xs leading-6 text-gray-500">
        <CheckCircle2 size={16} className="mt-1 shrink-0 text-[#087c45]" />
        <p>El bot debe estar invitado al servidor con permiso para ver el canal y enviar mensajes (View Channel, Send Messages, Embed Links). Los avisos se envían en segundo plano tras cada acción y su resultado queda reflejado arriba.</p>
      </Panel>
    </div>
  );
}
