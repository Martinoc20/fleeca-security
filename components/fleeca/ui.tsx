// Componentes de presentación sin estado (válidos en Server y Client Components).
import type { ComponentType, ReactNode, ButtonHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={cx(
        "rounded-2xl border border-[#e8eee9] bg-white shadow-[0_3px_14px_rgba(20,50,30,0.035)] dark:border-[#2b3b30] dark:bg-[#17231b]",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function SectionHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        {description && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

const tones = {
  green: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
  amber: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  violet: "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
  rose: "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
  gray: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
} as const;
export type Tone = keyof typeof tones;

export function StatCard({
  title,
  value,
  detail,
  icon: Icon,
  tone = "green",
}: {
  title: string;
  value: string | number;
  detail?: string;
  icon: ComponentType<{ size?: number }>;
  tone?: Tone;
}) {
  return (
    <Panel className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{title}</p>
          <p className="mt-3 truncate text-3xl font-bold tracking-tight">{value}</p>
          {detail && <p className="mt-1 text-[11px] text-gray-400">{detail}</p>}
        </div>
        <div className={cx("rounded-xl p-2.5", tones[tone])}>
          <Icon size={19} />
        </div>
      </div>
    </Panel>
  );
}

const statusTone: Record<string, Tone> = {
  activo: "green", aprobada: "green", disponible: "green", completada: "green", publicado: "green", ingreso: "green", cerrada: "gray", contratado: "green", aprobado: "green", reconocimiento: "green",
  en_curso: "blue", en_servicio: "blue", pendiente: "blue", entrevista: "blue", nuevo: "blue", en_revision: "amber", abierta: "amber",
  ausencia: "amber", mantenimiento: "amber", programada: "amber", borrador: "gray", advertencia: "amber", observacion: "blue",
  baja_actividad: "gray", rechazada: "rose", rechazado: "rose", suspendida: "rose", cancelada: "gray", fuera_servicio: "rose", gasto: "rose", sancion: "rose", suspension: "rose",
};

export function Badge({ children, tone, status }: { children: ReactNode; tone?: Tone; status?: string }) {
  const t = tone ?? (status ? statusTone[status] : undefined) ?? "gray";
  return <span className={cx("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold", tones[t])}>{children}</span>;
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "subtle"; loading?: boolean; size?: "sm" | "md" };
export function Button({ variant = "primary", loading, size = "md", className, children, disabled, type = "button", ...rest }: BtnProps) {
  const base = "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087c45]/40 disabled:cursor-not-allowed disabled:opacity-60";
  const sizes = { sm: "h-8 px-3 text-[11px]", md: "h-10 px-4 text-xs" };
  const variants = {
    primary: "bg-[#087c45] text-white shadow-sm hover:bg-[#066638]",
    ghost: "border border-[#e7ece8] text-gray-600 hover:bg-gray-50 dark:border-[#35473a] dark:text-gray-300 dark:hover:bg-[#243329]",
    danger: "bg-rose-600 text-white hover:bg-rose-700",
    subtle: "text-[#087c45] hover:bg-[#eaf5ee] dark:text-[#79d99e] dark:hover:bg-[#1d3928]",
  };
  return (
    <button type={type} disabled={disabled || loading} className={cx(base, sizes[size], variants[variant], className)} {...rest}>
      {loading && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  );
}

export function IconButton({ title, tone = "default", className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { title: string; tone?: "default" | "danger" }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      className={cx(
        "grid h-8 w-8 place-items-center rounded-lg transition disabled:opacity-50",
        tone === "danger" ? "text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30" : "text-gray-500 hover:bg-gray-100 dark:hover:bg-[#29382e]",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

const inputCls =
  "w-full rounded-xl border border-[#e3eae5] bg-white px-3 text-sm outline-none transition placeholder:text-gray-400 focus:border-[#087c45] focus:ring-2 focus:ring-[#087c45]/15 disabled:opacity-60 dark:border-[#35473a] dark:bg-[#101a14] dark:text-white";

function FieldLabel({ label, hint, required }: { label: string; hint?: string; required?: boolean }) {
  return (
    <span className="mb-1.5 flex items-center justify-between gap-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
      <span>
        {label}
        {required && <span className="text-rose-500"> *</span>}
      </span>
      {hint && <span className="font-normal text-gray-400">{hint}</span>}
    </span>
  );
}

export function Input({ label, hint, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className={cx("block", className)}>
      <FieldLabel label={label} hint={hint} required={rest.required} />
      <input className={cx(inputCls, "h-10")} {...rest} />
    </label>
  );
}

export function TextArea({ label, hint, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  return (
    <label className={cx("block", className)}>
      <FieldLabel label={label} hint={hint} required={rest.required} />
      <textarea className={cx(inputCls, "py-2.5 leading-6")} rows={4} {...rest} />
    </label>
  );
}

export function Select({ label, hint, className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string }) {
  return (
    <label className={cx("block", className)}>
      <FieldLabel label={label} hint={hint} required={rest.required} />
      <select className={cx(inputCls, "h-10")} {...rest}>
        {children}
      </select>
    </label>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; disabled?: boolean }) {
  return (
    <label className={cx("flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-[#f8faf8] p-4 dark:bg-[#202e24]", disabled && "cursor-not-allowed opacity-60")}>
      <span>
        <span className="block text-xs font-semibold">{label}</span>
        {description && <span className="mt-1 block text-[11px] text-gray-500">{description}</span>}
      </span>
      <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="relative h-6 w-11 shrink-0 rounded-full bg-gray-300 transition peer-checked:bg-[#087c45] peer-focus-visible:ring-2 peer-focus-visible:ring-[#087c45]/40 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5 dark:bg-gray-600" />
    </label>
  );
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: ComponentType<{ size?: number }>; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#eaf5ee] text-[#087c45] dark:bg-[#1d3928] dark:text-[#79d99e]">
        <Icon size={22} />
      </div>
      <p className="mt-4 text-sm font-semibold">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-gray-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Avatar({ name, fileId, size = 36 }: { name: string; fileId?: string | null; size?: number }) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .map((x) => x[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  if (fileId) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/api/archivos/${fileId}`} alt={name} width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-[#eaf5ee] font-bold text-[#087c45] dark:bg-[#1d3928] dark:text-[#79d99e]" style={{ width: size, height: size, fontSize: size * 0.33 }}>
      {initials || "?"}
    </span>
  );
}

export function Table({ head, children, minWidth = 640 }: { head: string[]; children: ReactNode; minWidth?: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left" style={{ minWidth }}>
        <thead className="bg-[#f8faf8] text-[10px] uppercase tracking-wider text-gray-500 dark:bg-[#202e24]">
          <tr>
            {head.map((h, i) => (
              <th key={h + i} className={cx("py-3", i === 0 ? "px-5" : "px-4")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#edf0ee] dark:divide-[#2b3b30]">{children}</tbody>
      </table>
    </div>
  );
}

export function InfoItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-[#f8faf8] p-3 dark:bg-[#202e24]">
      <p className="text-[10px] text-gray-500">{label}</p>
      <div className="mt-1 text-xs font-semibold break-words">{children}</div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-xl bg-gray-200/70 dark:bg-[#223329]", className)} />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Cargando">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}

export function NoAccess({ message = "No tienes permisos para acceder a esta sección." }: { message?: string }) {
  return (
    <Panel className="mx-auto max-w-lg p-8 text-center">
      <p className="text-base font-bold">Acceso restringido</p>
      <p className="mt-2 text-sm text-gray-500">{message}</p>
      <p className="mt-4 text-xs text-gray-400">Si crees que es un error, contacta con la administración.</p>
    </Panel>
  );
}
