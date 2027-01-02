"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type ChangeEvent } from "react";
import { LogOut, Menu, Moon, Search, ShieldCheck, Sun, X } from "lucide-react";
import type { Permission } from "@/lib/constants";
import { NAV, NAV_GROUPS, EXTRA_TITLES, type NavItem } from "./nav";
import { Avatar, cx } from "./ui";

export function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);
  const toggle = useCallback(() => {
    const next = document.documentElement.classList.contains("dark") ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try { localStorage.setItem("fleeca-theme", next); } catch {}
    setTheme(next);
  }, []);
  return { theme, toggle };
}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  return (
    <button onClick={toggle} title={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      aria-label="Cambiar tema"
      className={cx("grid h-10 w-10 place-items-center rounded-xl border border-[#e7ece8] text-gray-500 hover:bg-gray-50 dark:border-[#35473a] dark:text-gray-300 dark:hover:bg-[#243329]", className)}>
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
      <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#087c45] text-white"><ShieldCheck size={25} /></div>
      <div>
        <p className="text-[18px] font-extrabold tracking-[0.12em] text-[#087c45] dark:text-[#79d99e]">FLEECA SECURITY</p>
        <p className="text-[10px] font-semibold tracking-[0.24em] text-gray-500">PLATAFORMA INSTITUCIONAL</p>
      </div>
    </div>
  );
}

export type ShellViewer = {
  name: string;
  username: string;
  rankName: string | null;
  rankPosition: number | null;
  employeeId: string | null;
  photoFileId: string | null;
  isSuperAdmin: boolean;
  permissions: Permission[];
};

function UserMenu(){
 const [pending,setPending]=useState(false);
 async function leave(){
  setPending(true);
  await fetch("/api/acceso",{method:"DELETE"});
  window.location.href="/acceso";
 }
 return <button onClick={leave} disabled={pending} title="Salir del entorno privado" aria-label="Salir del entorno privado" className="flex h-10 items-center gap-2 rounded-xl border border-[#e7ece8] px-3 text-xs font-semibold text-gray-500 hover:bg-gray-50 disabled:opacity-50 dark:border-[#35473a] dark:text-gray-300 dark:hover:bg-[#243329]">
  <LogOut size={16}/>{pending?"Saliendo…":"Salir"}
 </button>;
}

export function AppShell({ viewer, children }: { viewer: ShellViewer; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [switchingRank, setSwitchingRank] = useState(false);

  async function changeLabRank(event: ChangeEvent<HTMLSelectElement>) {
    const rankPosition = Number(event.target.value);
    setSwitchingRank(true);
    try {
      const response = await fetch("/api/lab/identity", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rankPosition }) });
      if (!response.ok) throw new Error("No se pudo cambiar la ficha");
      window.location.reload();
    } catch { window.alert("No se pudo cambiar la ficha de prueba."); }
    finally { setSwitchingRank(false); }
  }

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
      {mobileOpen && (
        <div className="fixed inset-0 z-40 fleeca-overlay-enter">
          <button
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-black/25 backdrop-blur-md transition-opacity"
            aria-label="Cerrar menú"
          />
          <aside className="absolute inset-y-0 left-0 z-50 flex w-[min(86vw,285px)] flex-col overflow-y-auto border-r border-[#e7eee9] bg-white p-5 shadow-2xl fleeca-drawer-enter dark:border-[#29382e] dark:bg-[#17231b] lg:w-[258px] lg:p-0">
            <div className="flex h-[62px] items-center justify-between border-b border-[#edf0ee] pb-4 dark:border-[#29382e] lg:h-[82px] lg:px-6">
              <Link href="/" onClick={() => setMobileOpen(false)}><Brand /></Link>
              <button onClick={() => setMobileOpen(false)} aria-label="Cerrar menú" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-[#29382e]">
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-6 lg:px-4">
              {groups.map(({ group, items }) => (
                <div key={group} className="mb-6">
                  <p className="mb-2 px-3 text-[10px] font-bold tracking-[0.17em] text-gray-400">{group}</p>
                  <nav className="space-y-1">{items.map(navLink)}</nav>
                </div>
              ))}
            </div>
            <div className="border-t border-[#edf0ee] pt-4 dark:border-[#29382e] lg:p-4">
              <Link href={viewer.employeeId ? `/personal/${viewer.employeeId}` : "/perfil"} onClick={() => setMobileOpen(false)} className="flex w-full items-center gap-3 rounded-xl bg-[#f7f9f8] p-3 text-left hover:bg-[#eef4f0] dark:bg-[#202e24] dark:hover:bg-[#243329]">
                <Avatar name={viewer.name} fileId={viewer.photoFileId} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-xs">{viewer.name}</b>
                  <small className="text-[10px] text-gray-500">{viewer.rankName ?? (viewer.isSuperAdmin ? "Administrador principal" : "Sin ficha vinculada")}</small>
                </span>
              </Link>
              <p className="mt-4 text-center text-[10px] text-gray-400">FLEECA SECURITY · PÚBLICA 2.0.0 · LAB 2.1.0</p>
            </div>
          </aside>
        </div>
      )}

      <main>
        <header className="sticky top-0 z-20 flex h-[82px] items-center justify-between gap-3 border-b border-[#e7eee9] bg-white/95 px-4 backdrop-blur-xl dark:border-[#29382e] dark:bg-[#17231b]/95 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-[#29382e]" aria-label="Abrir menú">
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
            <select aria-label="Cambiar ficha de prueba" title="Cambiar identidad de Fleeca Lab" value={viewer.rankPosition ?? 1} onChange={changeLabRank} disabled={switchingRank} className="h-10 max-w-[150px] rounded-xl border border-[#e7ece8] bg-white px-2 text-xs font-semibold text-gray-600 outline-none focus:border-[#087c45] disabled:opacity-60 dark:border-[#35473a] dark:bg-[#101a14] dark:text-gray-200 sm:max-w-[190px]"><option value={1}>Lab · Cúpula</option><option value={2}>Lab · CEO</option><option value={3}>Lab · Director</option><option value={4}>Lab · Sub Director</option><option value={5}>Lab · Coordinador</option><option value={6}>Lab · Supervisor</option><option value={7}>Lab · RRHH</option><option value={8}>Lab · Oficial III</option><option value={9}>Lab · Oficial II</option><option value={10}>Lab · Oficial I</option><option value={11}>Lab · En Prácticas</option></select>
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>
        <div key={pathname} className="mx-auto max-w-[1550px] space-y-6 p-4 md:p-8 fleeca-page-enter">
          {children}
          <footer className="flex flex-wrap justify-between gap-2 border-t border-[#e7eee9] pt-5 text-[10px] text-gray-400 dark:border-[#29382e]">
            <span>Fleeca Security · Plataforma institucional</span>
            <span>Pública 2.0.0 · Fleeca Lab 2.1.0</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
