"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";
import { Button, cx } from "./ui";

// ---------------------------------------------------------------- API
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Llamada a la API propia. Lanza ApiError con el mensaje del servidor. */
export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method ?? (opts.body || opts.form ? "POST" : "GET"),
    headers: opts.form ? undefined : opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    credentials: "same-origin",
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* respuesta vacía */
  }
  if (!res.ok) {
    const msg = (data as { error?: string; message?: string } | null)?.error ?? (data as { message?: string } | null)?.message ?? `Error ${res.status}`;
    // Sesión caducada: recarga completa hacia el acceso.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (res.status === 401 && typeof window !== "undefined") window.location.href = "/login";
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

// ---------------------------------------------------------------- Toasts
type Toast = { id: number; kind: "success" | "error" | "info"; message: string };
type Ctx = {
  toast: (message: string, kind?: Toast["kind"]) => void;
  confirm: (opts: ConfirmOpts) => Promise<boolean>;
};
type ConfirmOpts = { title: string; message?: string; confirmLabel?: string; danger?: boolean };

const FeedbackContext = createContext<Ctx | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmState, setConfirmState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const idRef = useRef(0);

  const toast = useCallback((message: string, kind: Toast["kind"] = "success") => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3500);
  }, []);

  const confirm = useCallback((opts: ConfirmOpts) => new Promise<boolean>((resolve) => setConfirmState({ ...opts, resolve })), []);

  const close = (v: boolean) => {
    confirmState?.resolve(v);
    setConfirmState(null);
  };

  return (
    <FeedbackContext value={{ toast, confirm }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(92vw,360px)] flex-col gap-2" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cx(
              "pointer-events-auto flex items-start gap-3 rounded-xl border bg-white p-3.5 text-xs shadow-xl animate-in fade-in slide-in-from-bottom-2 dark:bg-[#17231b]",
              t.kind === "success" && "border-emerald-200 dark:border-emerald-900",
              t.kind === "error" && "border-rose-200 dark:border-rose-900",
              t.kind === "info" && "border-blue-200 dark:border-blue-900",
            )}
          >
            {t.kind === "success" && <CheckCircle2 size={17} className="shrink-0 text-emerald-600" />}
            {t.kind === "error" && <AlertTriangle size={17} className="shrink-0 text-rose-600" />}
            {t.kind === "info" && <Info size={17} className="shrink-0 text-blue-600" />}
            <p className="flex-1 leading-5">{t.message}</p>
            <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
      <Modal open={!!confirmState} onClose={() => close(false)} title={confirmState?.title ?? ""} size="sm">
        {confirmState?.message && <p className="text-sm leading-6 text-gray-600 dark:text-gray-300">{confirmState.message}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button variant={confirmState?.danger ? "danger" : "primary"} onClick={() => close(true)} autoFocus>
            {confirmState?.confirmLabel ?? "Confirmar"}
          </Button>
        </div>
      </Modal>
    </FeedbackContext>
  );
}

export function useFeedback() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error("useFeedback debe usarse dentro de FeedbackProvider");
  return ctx;
}

// ---------------------------------------------------------------- Modal
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open || !mounted) return null;
  const widths = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" };
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 bg-black/50 animate-in fade-in" onClick={onClose} aria-label="Cerrar" tabIndex={-1} />
      <div className={cx("relative max-h-[92vh] w-full overflow-y-auto rounded-2xl border border-[#e7ece8] bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 dark:border-[#35473a] dark:bg-[#17231b]", widths[size])}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">{title}</h2>
            {description && <p className="mt-1 text-xs text-gray-500">{description}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-[#29382e]" aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Pie estándar de formularios en modales. */
export function FormActions({ onCancel, loading, submitLabel = "Guardar" }: { onCancel: () => void; loading?: boolean; submitLabel?: string }) {
  return (
    <div className="flex justify-end gap-2 border-t border-[#edf0ee] pt-4 dark:border-[#2b3b30]">
      <Button variant="ghost" onClick={onCancel} disabled={loading}>
        Cancelar
      </Button>
      <Button type="submit" loading={loading}>
        {submitLabel}
      </Button>
    </div>
  );
}

/** Hook para acciones asíncronas con estado de carga, aviso y refresco de datos del servidor. */
export function useAction() {
  const { toast } = useFeedback();
  const [pending, setPending] = useState(false);
  const run = useCallback(
    async <T,>(fn: () => Promise<T>, success?: string): Promise<T | undefined> => {
      setPending(true);
      try {
        const r = await fn();
        if (success) toast(success, "success");
        return r;
      } catch (e) {
        toast(e instanceof Error ? e.message : "Ha ocurrido un error.", "error");
        return undefined;
      } finally {
        setPending(false);
      }
    },
    [toast],
  );
  return { pending, run };
}
