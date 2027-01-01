"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Bell, ChevronDown, LogOut, Menu, Moon, Search, ShieldCheck, Sun, UserRound, X, IdCard, CheckCheck } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { fmtDateTime } from "@/lib/format";
import type { Permission } from "@/lib/constants";
import { NAV, NAV_GROUPS, EXTRA_TITLES, type NavItem } from "./nav";
import { Avatar, cx } from "./ui";
import { api } from "./feedback";

export type ShellViewer = {
  name: string;
  username: string;
  rankName: string | null;
  employeeId: string | null;
  photoFileId: string | null;
  isSuperAdmin: boolean;
  permissions: Permission[];
};

type NotificationItem = { id: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string };

export function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);
  const toggle = useCallback(() => {
    const next = document.documentElement.classList.contains("dark") ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("fleeca-theme", next);
    } catch {}
    setTheme(next);
  }, []);
  return { theme, toggle };
}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  return (
    <button
      onClick={toggle}
      title={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      aria-label="Cambiar tema"
      className={cx(
        "grid h-10 w-10 place-items-center rounded-xl border border-[#e7ece8] text-gray-500 hover:bg-gray-50 dark:border-[#35473a] dark:text-gray-300 dark:hover:bg-[#243329]",
        className,
      )}
    >
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#087c45] text-white">
        <ShieldCheck size={25} />
      </div>
      <div>
        <p className="text-[18px] font-extrabold tracking-[0.12em] text-[#087c45] dark:text-[#79d99e]">FLEECA SECURITY</p>
        <p className="text-[10px] font-semibold tracking-[0.24em] text-gray-500">PLATAFORMA INSTITUCIONAL</p>
      </div>
    </div>
  );
}

function NotificationsBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ notifications: NotificationItem[]; unread: number }>("/api/notificaciones?limite=8");
      setItems(data.notifications);
      setUnread(data.unread);
    } catch {
      /* silencioso */
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 45_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const markAll = async () => {
    setLoading(true);
    try {
      await api("/api/notificaciones", { method: "PATCH", body: { all: true } });
      await load();
    } finally {
      setLoading(false);
    }
  };

  const openItem = async (n: NotificationItem) => {
    setOpen(false);
    if (!n.readAt) {
      void api("/api/notificaciones", { method: "PATCH", body: { ids: [n.id] } }).then(load);
    }
    if (n.link) router.push(n.link);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => {
          setOpen(!open);
          if (!open) void load();
        }}
        aria-label={`Notificaciones${unread ? ` (${unread} sin leer)` : ""}`}
        className="relative grid h-10 w-10 place-items-center rounded-xl border border-[#e7ece8] text-gray-500 hover:bg-gray-50 dark:border-[#35473a] dark:text-gray-300 dark:hover:bg-[#243329]"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-[min(92vw,360px)] rounded-2xl border border-[#e7ece8] bg-white p-3 shadow-xl dark:border-[#35473a] dark:bg-[#17231b]">
          <div className="mb-2 flex items-center justify-between px-1">
            <p className="text-sm font-bold">Notificaciones</p>
            {unread > 0 && (
              <button onClick={markAll} disabled={loading} className="flex items-center gap-1 text-[11px] font-semibold text-[#087c45] hover:underline disabled:opacity-50 dark:text-[#79d99e]">
                <CheckCheck size={13} /> Marcar todo como leído
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {items.length ? (
              items.map((n) => (
                <button key={n.id} onClick={() => openItem(n)} className="flex w-full gap-3 rounded-xl p-3 text-left hover:bg-gray-50 dark:hover:bg-[#243329]">
                  <span className={cx("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-[#087c45]")} />
                  <span className="min-w-0 flex-1">
                    <b className="block text-xs">{n.title}</b>
                    <span className="mt-0.5 line-clamp-2 block text-[11px] text-gray-500">{n.body}</span>
                    <span className="mt-1 block text-[10px] text-gray-400">{fmtDateTime(n.createdAt)}</span>
                  </span>
                </button>
              ))
            ) : (
              <p className="py-8 text-center text-xs text-gray-400">No tienes notificaciones.</p>
            )}
          </div>
          <Link href="/notificaciones" onClick={() => setOpen(false)} className="mt-2 block rounded-xl py-2 text-center text-xs font-semibold text-[#087c45] hover:bg-[#eaf5ee] dark:text-[#79d99e] dark:hover:bg-[#1d3928]">
            Ver todas
          </Link>
        </div>
      )}
    </div>
  );
}

function UserMenu({ viewer }: { viewer: ShellViewer }) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);
  const signOut = async () => {
    setSigningOut(true);
    await authClient.signOut();
    // Recarga completa para descartar la caché del router tras cerrar sesión.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
  };
  const roleLabel = viewer.rankName ?? (viewer.isSuperAdmin ? "Administrador principal" : "Sin ficha vinculada");
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-gray-50 dark:hover:bg-[#243329]" aria-label="Menú de usuario">
        <Avatar name={viewer.name} fileId={viewer.photoFileId} />
        <span className="hidden text-left sm:block">
          <b className="block max-w-36 truncate text-xs">{viewer.name}</b>
          <small className="text-[10px] text-gray-500">{roleLabel}</small>
        </span>
        <ChevronDown size={14} className="hidden text-gray-400 sm:block" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-60 rounded-2xl border border-[#e7ece8] bg-white p-2 shadow-xl dark:border-[#35473a] dark:bg-[#17231b]">
          <div className="border-b border-gray-100 px-3 py-2 dark:border-[#35473a]">
            <p className="truncate text-xs font-bold">{viewer.name}</p>
            <p className="text-[10px] text-gray-500">@{viewer.username} · {roleLabel}</p>
          </div>
          {viewer.employeeId && (
            <Link href={`/personal/${viewer.employeeId}`} onClick={() => setOpen(false)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-xs hover:bg-gray-50 dark:hover:bg-[#243329]">
              <IdCard size={15} /> Mi ficha de empleado
            </Link>
          )}
          <Link href="/perfil" onClick={() => setOpen(false)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-xs hover:bg-gray-50 dark:hover:bg-[#243329]">
            <UserRound size={15} /> Mi cuenta y seguridad
          </Link>
          <button onClick={signOut} disabled={signingOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-xs text-rose-600 hover:bg-rose-50 disabled:opacity-60 dark:hover:bg-rose-950/30">
            <LogOut size={15} /> {signingOut ? "Cerrando sesión…" : "Cerrar sesión"}
          </button>
        </div>
      )}
    </div>
  );
}

export function AppShell({ viewer, children }: { viewer: ShellViewer; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");

  const nav = useMemo(() => NAV.filter((n) => !n.permission || viewer.permissions.includes(n.permission)), [viewer.permissions]);
  const current = [...NAV, ...EXTRA_TITLES].filter((n) => isActive(pathname, n.href)).sort((a, b) => b.href.length - a.href.length)[0];
  const results = search ? nav.filter((n) => n.label.toLowerCase().includes(search.toLowerCase())) : [];

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMobileOpen(false), [pathname]);

  const navLink = (item: NavItem) => {
    const Icon = item.icon;
    const active = isActive(pathname, item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        className={cx(
          "group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition",
          active ? "bg-[#eaf5ee] text-[#087c45] dark:bg-[#1d3928] dark:text-[#79d99e]" : "text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-[#223329] dark:hover:text-white",
        )}
      >
        <Icon size={17} strokeWidth={1.8} />
        <span className="flex-1">{item.label}</span>
        {active && <span className="h-1.5 w-1.5 rounded-full bg-[#087c45]" />}
      </Link>
    );
  };

  const groups = NAV_GROUPS.map((g) => ({ group: g, items: nav.filter((n) => n.group === g) })).filter((g) => g.items.length);

  return (
    <div className="min-h-screen bg-[#f6f9f7] text-[#202923] dark:bg-[#101a14] dark:text-[#e8f1eb]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[258px] flex-col border-r border-[#e7eee9] bg-white dark:border-[#29382e] dark:bg-[#17231b] lg:flex">
        <div className="flex h-[82px] items-center border-b border-[#edf0ee] px-6 dark:border-[#29382e]">
          <Link href="/">
            <Brand />
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-6">
          {groups.map(({ group, items }) => (
            <div key={group} className="mb-6">
              <p className="mb-2 px-3 text-[10px] font-bold tracking-[0.17em] text-gray-400">{group}</p>
              <nav className="space-y-1">{items.map(navLink)}</nav>
            </div>
          ))}
        </div>
        <div className="border-t border-[#edf0ee] p-4 dark:border-[#29382e]">
          <Link href={viewer.employeeId ? `/personal/${viewer.employeeId}` : "/perfil"} className="flex w-full items-center gap-3 rounded-xl bg-[#f7f9f8] p-3 text-left hover:bg-[#eef4f0] dark:bg-[#202e24] dark:hover:bg-[#243329]">
            <Avatar name={viewer.name} fileId={viewer.photoFileId} />
            <span className="min-w-0 flex-1">
              <b className="block truncate text-xs">{viewer.name}</b>
              <small className="text-[10px] text-gray-500">{viewer.rankName ?? (viewer.isSuperAdmin ? "Administrador principal" : "Sin ficha vinculada")}</small>
            </span>
          </Link>
          <p className="mt-4 text-center text-[10px] text-gray-400">FLEECA SECURITY · v1.2.0</p>
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button onClick={() => setMobileOpen(false)} className="absolute inset-0 bg-black/40" aria-label="Cerrar menú" />
          <aside className="absolute inset-y-0 left-0 flex w-[285px] flex-col overflow-y-auto bg-white p-5 dark:bg-[#17231b]">
            <div className="mb-7 flex items-center justify-between">
              <Brand />
              <button onClick={() => setMobileOpen(false)} aria-label="Cerrar menú">
                <X size={20} />
              </button>
            </div>
            {groups.map(({ group, items }) => (
              <div key={group} className="mb-5">
                <p className="mb-2 px-3 text-[10px] font-bold tracking-[0.17em] text-gray-400">{group}</p>
                <nav className="space-y-1">{items.map(navLink)}</nav>
              </div>
            ))}
          </aside>
        </div>
      )}

      <main className="lg:pl-[258px]">
        <header className="sticky top-0 z-20 flex h-[82px] items-center justify-between gap-3 border-b border-[#e7eee9] bg-white/95 px-4 backdrop-blur-xl dark:border-[#29382e] dark:bg-[#17231b]/95 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-[#29382e] lg:hidden" aria-label="Abrir menú">
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-wider text-gray-400">FLEECA SECURITY / INSTITUCIONAL</p>
              <p className="mt-1 truncate text-base font-bold">{current?.label ?? "Panel"}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative hidden md:block">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && results[0]) {
                    router.push(results[0].href);
                    setSearch("");
                  }
                  if (e.key === "Escape") setSearch("");
                }}
                placeholder="Buscar módulo..."
                aria-label="Buscar módulo"
                className="h-10 w-48 rounded-xl border border-[#e7ece8] bg-[#fbfcfb] pl-9 pr-3 text-xs outline-none focus:border-[#087c45] dark:border-[#35473a] dark:bg-[#101a14]"
              />
              {search && (
                <div className="absolute right-0 top-12 z-50 w-56 rounded-xl border border-[#e7ece8] bg-white p-2 shadow-xl dark:border-[#35473a] dark:bg-[#17231b]">
                  {results.map((n) => {
                    const Icon = n.icon;
                    return (
                      <Link key={n.href} href={n.href} onClick={() => setSearch("")} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs hover:bg-gray-50 dark:hover:bg-[#243329]">
                        <Icon size={15} />
                        {n.label}
                      </Link>
                    );
                  })}
                  {results.length === 0 && <p className="p-3 text-xs text-gray-400">Sin resultados.</p>}
                </div>
              )}
            </div>
            <ThemeToggle />
            <NotificationsBell />
            <UserMenu viewer={viewer} />
          </div>
        </header>
        <div className="mx-auto max-w-[1550px] space-y-6 p-4 md:p-8">
          {children}
          <footer className="flex flex-wrap justify-between gap-2 border-t border-[#e7eee9] pt-5 text-[10px] text-gray-400 dark:border-[#29382e]">
            <span>Fleeca Security · Plataforma institucional</span>
            <span>GTAHub · SAES · v1.2.0</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
