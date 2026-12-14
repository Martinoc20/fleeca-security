"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  LayoutDashboard, Users, ClipboardList, CarFront, Wallet, ShieldAlert,
  Megaphone, History, Settings, Search, Bell, ChevronDown, ShieldCheck,
  TrendingUp, UserCheck, Clock3, ArrowUpRight, Plus, Moon, Sun, X, Menu,
  UserRound, Check, Bot, Pencil, Trash2, Activity, Shield, CircleDollarSign,
  Wrench, CheckCircle2, Eye, Save, UserPlus, Car, Download,
} from "lucide-react";

type EmployeeStatus = "Activo" | "Ausencia" | "Baja de actividad";
type Employee = {
  id: number; name: string; username: string; rank: string;
  status: EmployeeStatus; joined: string; discord: string;
};
type Notice = { id: number; title: string; body: string; date: string; author: string };
type Operation = { id: number; title: string; type: string; responsible: string; status: string; date: string };
type Vehicle = { id: number; name: string; plate: string; status: string; assigned: string };
type Transaction = { id: number; concept: string; type: "Ingreso" | "Gasto"; amount: number; date: string };
type ActivityItem = { id: number; title: string; detail: string; date: string };
type Incident = { id: number; employee: string; reason: string; measure: string; date: string; status: string };

const ranks = ["Cúpula", "CEO", "Director", "Sub Director", "Coordinador", "Supervisor", "RRHH", "Oficial III", "Oficial II", "Oficial I", "En Prácticas"];
const nav = [
  { label: "Dashboard", icon: LayoutDashboard, group: "GENERAL" },
  { label: "Personal", icon: Users, group: "GESTIÓN" },
  { label: "Operaciones", icon: ClipboardList, group: "GESTIÓN" },
  { label: "Flota", icon: CarFront, group: "GESTIÓN" },
  { label: "Finanzas", icon: Wallet, group: "GESTIÓN" },
  { label: "Disciplina", icon: ShieldAlert, group: "GESTIÓN" },
  { label: "Comunicados", icon: Megaphone, group: "COMUNICACIÓN" },
  { label: "Fleeca Bot", icon: Bot, group: "SISTEMA" },
  { label: "Auditoría", icon: History, group: "SISTEMA" },
  { label: "Configuración", icon: Settings, group: "SISTEMA" },
];

const seedEmployees: Employee[] = [
  { id: 1, name: "Adrián Delgado", username: "ad.delgado", rank: "Director", status: "Activo", joined: "02/08/2026", discord: "ad.delgado" },
  { id: 2, name: "Santiago Vélez", username: "s.velez", rank: "Coordinador", status: "Activo", joined: "14/08/2026", discord: "svelez" },
  { id: 3, name: "Mateo Restrepo", username: "m.restrepo", rank: "Supervisor", status: "Activo", joined: "21/08/2026", discord: "mateo.r" },
  { id: 4, name: "Daniel Cárdenas", username: "d.cardenas", rank: "Oficial II", status: "Ausencia", joined: "01/09/2026", discord: "dcardenas" },
  { id: 5, name: "Samuel Ospina", username: "s.ospina", rank: "Oficial I", status: "Baja de actividad", joined: "10/09/2026", discord: "sospina" },
];
const seedRequests = [
  { id: 101, name: "Andrés Molina", username: "a.molina", date: "14/12/2026", discord: "andres.m" },
  { id: 102, name: "Nicolás Ríos", username: "n.rios", date: "13/12/2026", discord: "nrios" },
];
const seedOperations: Operation[] = [
  { id: 201, title: "Escolta ejecutiva", type: "Escolta", responsible: "Santiago Vélez", status: "En curso", date: "14/12/2026" },
  { id: 202, title: "Vigilancia de instalaciones", type: "Vigilancia", responsible: "Mateo Restrepo", status: "Completada", date: "13/12/2026" },
  { id: 203, title: "Traslado de valores", type: "Transporte", responsible: "Adrián Delgado", status: "Programada", date: "12/12/2026" },
];
const seedVehicles: Vehicle[] = [
  { id: 301, name: "SUV de seguridad", plate: "FS-001", status: "Disponible", assigned: "Sin asignar" },
  { id: 302, name: "Sedán ejecutivo", plate: "FS-002", status: "En servicio", assigned: "Santiago Vélez" },
  { id: 303, name: "Vehículo de apoyo", plate: "FS-003", status: "Mantenimiento", assigned: "Taller" },
];
const seedTransactions: Transaction[] = [
  { id: 401, concept: "Pago de servicio", type: "Ingreso", amount: 85000, date: "14/12/2026" },
  { id: 402, concept: "Mantenimiento de flota", type: "Gasto", amount: 18000, date: "13/12/2026" },
  { id: 403, concept: "Pago de servicio", type: "Ingreso", amount: 62000, date: "12/12/2026" },
];
const seedNotices: Notice[] = [
  { id: 501, title: "Actualización de protocolos", body: "Se recuerda al personal revisar los procedimientos internos antes de iniciar sus turnos.", date: "14/12/2026", author: "Dirección" },
  { id: 502, title: "Reunión general", body: "La próxima reunión institucional será anunciada por los canales oficiales.", date: "12/12/2026", author: "Coordinación" },
];
const seedIncidents: Incident[] = [];
const seedActivity: ActivityItem[] = [
  { id: 1, title: "Nuevo empleado registrado", detail: "Solicitud pendiente de aprobación", date: "Hace 12 minutos" },
  { id: 2, title: "Actualización de personal", detail: "Se modificó un registro de empleado", date: "Hace 38 minutos" },
  { id: 3, title: "Nuevo comunicado", detail: "Comunicado institucional publicado", date: "Hace 2 horas" },
];

const money = (amount: number) => `$${amount.toLocaleString("es-CO")}`;
const today = () => new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());

function cn(...classes: (string | false | undefined)[]) { return classes.filter(Boolean).join(" "); }

function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={cn("rounded-2xl border border-[#e8eee9] bg-white shadow-[0_3px_14px_rgba(20,50,30,0.035)] dark:border-[#2b3b30] dark:bg-[#17231b]", className)}>{children}</section>;
}
function SectionHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-bold tracking-tight">{title}</h2>{description && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{description}</p>}</div>{action}</div>;
}
function StatCard({ title, value, detail, icon: Icon, tone = "green" }: { title: string; value: string; detail: string; icon: typeof Users; tone?: string }) {
  const tones: Record<string, string> = {
    green: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
    amber: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
    violet: "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
  };
  return <Panel className="p-5"><div className="flex items-start justify-between"><div><p className="text-xs font-medium text-gray-500 dark:text-gray-400">{title}</p><p className="mt-3 text-3xl font-bold tracking-tight">{value}</p><p className="mt-1 text-[11px] text-gray-400">{detail}</p></div><div className={cn("rounded-xl p-2.5", tones[tone])}><Icon size={19}/></div></div></Panel>;
}
function Status({ children }: { children: string }) {
  const color = children === "Activo" || children === "Disponible" || children === "Completada" || children === "Aprobada"
    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
    : children === "En curso" || children === "En servicio" || children === "Pendiente"
      ? "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
      : children === "Mantenimiento" || children === "Ausencia" || children === "Programada"
        ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
        : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300";
  return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold", color)}>{children}</span>;
}
function PrimaryButton({ children, onClick, type = "button" }: { children: ReactNode; onClick?: () => void; type?: "button" | "submit" }) {
  return <button type={type} onClick={onClick} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#087c45] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#066638] focus:outline-none focus:ring-2 focus:ring-[#087c45]/30">{children}</button>;
}
function GhostButton({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return <button onClick={onClick} className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[#e7ece8] px-3 text-xs font-medium text-gray-600 transition hover:bg-gray-50 dark:border-[#35473a] dark:text-gray-300 dark:hover:bg-[#243329]">{children}</button>;
}
function Field({ label, value, onChange, placeholder, type = "text", required = false }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string; required?: boolean }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-semibold text-gray-600 dark:text-gray-300">{label}</span><input required={required} type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-10 w-full rounded-xl border border-[#e3eae5] bg-white px-3 text-sm outline-none transition placeholder:text-gray-400 focus:border-[#087c45] dark:border-[#35473a] dark:bg-[#101a14] dark:text-white"/></label>;
}

export default function Home() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [section, setSection] = useState("Dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [modal, setModal] = useState<"employee" | "operation" | "notice" | "vehicle" | "transaction" | "incident" | "profile" | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [dateLong, setDateLong] = useState("");
  const [employees, setEmployees] = useState(seedEmployees);
  const [requests, setRequests] = useState(seedRequests);
  const [operations, setOperations] = useState(seedOperations);
  const [vehicles, setVehicles] = useState(seedVehicles);
  const [transactions, setTransactions] = useState(seedTransactions);
  const [incidents, setIncidents] = useState(seedIncidents);
  const [notices, setNotices] = useState(seedNotices);
  const [activities, setActivities] = useState(seedActivity);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Todos");
  const [botConnected, setBotConnected] = useState(false);
  const [botChannel, setBotChannel] = useState("");
  const [botServer, setBotServer] = useState("");
  const [profileName, setProfileName] = useState("Administrador");
  const [profileRank, setProfileRank] = useState("Cúpula");
  const [form, setForm] = useState<Record<string, string>>({});

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const savedTheme = localStorage.getItem("fleeca-theme");
    setDateLong(
  new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date())
);
    if (savedTheme === "dark" || savedTheme === "light") {
      setTheme(savedTheme);
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    }
    const load = <T,>(key: string, fallback: T): T => {
      try { const raw = localStorage.getItem(`fleeca-${key}`); return raw ? JSON.parse(raw) as T : fallback; }
      catch { return fallback; }
    };
    setEmployees(load("employees", seedEmployees));
    setRequests(load("requests", seedRequests));
    setOperations(load("operations", seedOperations));
    setVehicles(load("vehicles", seedVehicles));
    setTransactions(load("transactions", seedTransactions));
    setIncidents(load("incidents", seedIncidents));
    setNotices(load("notices", seedNotices));
    setActivities(load("activities", seedActivity));
    setBotConnected(load("bot-connected", false));
    setBotChannel(load("bot-channel", ""));
    setBotServer(load("bot-server", ""));
    setProfileName(load("profile-name", "Administrador"));
    setProfileRank(load("profile-rank", "Cúpula"));
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!hydrated) return;
    const save = (key: string, value: unknown) => localStorage.setItem(`fleeca-${key}`, JSON.stringify(value));
    save("employees", employees); save("requests", requests); save("operations", operations);
    save("vehicles", vehicles); save("transactions", transactions); save("incidents", incidents); save("notices", notices);
    save("activities", activities); save("bot-connected", botConnected);
    save("bot-channel", botChannel); save("bot-server", botServer);
    save("profile-name", profileName); save("profile-rank", profileRank);
  }, [hydrated, employees, requests, operations, vehicles, transactions, incidents, notices, activities, botConnected, botChannel, botServer, profileName, profileRank]);

  const pushActivity = (title: string, detail: string) => {
    setActivities((old) => [{ id: Date.now(), title, detail, date: "Ahora" }, ...old].slice(0, 30));
  };
  const go = (target: string) => { setSection(target); setMobileOpen(false); setSearch(""); setNotificationsOpen(false); setProfileOpen(false); setSelectedEmployee(null); };
  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next); localStorage.setItem("fleeca-theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  };
  const filteredNav = useMemo(() => nav.filter((item) => item.label.toLowerCase().includes(search.toLowerCase())), [search]);
  const filteredEmployees = employees.filter((e) => `${e.name} ${e.username} ${e.rank}`.toLowerCase().includes(query.toLowerCase()) && (filter === "Todos" || e.status === filter || e.rank === filter));
  const totalIncome = transactions.filter((t) => t.type === "Ingreso").reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions.filter((t) => t.type === "Gasto").reduce((sum, t) => sum + t.amount, 0);
  const openModal = (kind: typeof modal) => { setForm({}); setModal(kind); };
  const submitForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const id = Date.now();
    if (modal === "employee") {
      const employee: Employee = { id, name: form.name || "Nuevo empleado", username: form.username || "nuevo.usuario", rank: form.rank || "En Prácticas", status: "Activo", joined: today(), discord: form.discord || "Sin vincular" };
      setEmployees((old) => [employee, ...old]); pushActivity("Empleado añadido", employee.name);
    } else if (modal === "operation") {
      const item: Operation = { id, title: form.title || "Nueva operación", type: form.type || "General", responsible: form.responsible || "Sin asignar", status: "Programada", date: today() };
      setOperations((old) => [item, ...old]); pushActivity("Operación registrada", item.title);
    } else if (modal === "notice") {
      const item: Notice = { id, title: form.title || "Nuevo comunicado", body: form.body || "", date: today(), author: profileName };
      setNotices((old) => [item, ...old]); pushActivity("Comunicado publicado", item.title);
    } else if (modal === "vehicle") {
      const item: Vehicle = { id, name: form.name || "Vehículo", plate: form.plate || "Sin placa", status: form.status || "Disponible", assigned: form.assigned || "Sin asignar" };
      setVehicles((old) => [item, ...old]); pushActivity("Vehículo registrado", item.name);
    } else if (modal === "transaction") {
      const item: Transaction = { id, concept: form.concept || "Movimiento", type: (form.type as "Ingreso" | "Gasto") || "Ingreso", amount: Number(form.amount || 0), date: today() };
      setTransactions((old) => [item, ...old]); pushActivity("Movimiento financiero registrado", item.concept);
    }
    setModal(null);
  };
  const approveRequest = (id: number, approve: boolean) => {
    const request = requests.find((r) => r.id === id);
    if (request && approve) {
      setEmployees((old) => [{ id: Date.now(), name: request.name, username: request.username, rank: "En Prácticas", status: "Activo", joined: today(), discord: request.discord }, ...old]);
      pushActivity("Solicitud aprobada", request.name);
    } else if (request) pushActivity("Solicitud rechazada", request.name);
    setRequests((old) => old.filter((r) => r.id !== id));
  };
  const updateEmployeeStatus = (employee: Employee) => {
    const next: EmployeeStatus = employee.status === "Activo" ? "Ausencia" : employee.status === "Ausencia" ? "Baja de actividad" : "Activo";
    setEmployees((old) => old.map((e) => e.id === employee.id ? { ...e, status: next } : e));
    pushActivity("Estado de empleado actualizado", `${employee.name}: ${next}`);
  };
  const removeEmployee = (id: number) => {
    const person = employees.find((e) => e.id === id);
    setEmployees((old) => old.filter((e) => e.id !== id));
    if (person) pushActivity("Empleado dado de baja", person.name);
    setSelectedEmployee(null);
  };

  const navButton = (item: typeof nav[number]) => {
    const Icon = item.icon;
    return <button key={item.label} onClick={() => go(item.label)} className={cn("group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition", section === item.label ? "bg-[#eaf5ee] text-[#087c45] dark:bg-[#1d3928] dark:text-[#79d99e]" : "text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-[#223329] dark:hover:text-white")}>
      <Icon size={17} strokeWidth={1.8}/><span className="flex-1">{item.label}</span>{section === item.label && <span className="h-1.5 w-1.5 rounded-full bg-[#087c45]"/>}
    </button>;
  };

  const headerActions = <div className="flex items-center gap-2">
    <button onClick={toggleTheme} title="Cambiar tema" className="grid h-10 w-10 place-items-center rounded-xl border border-[#e7ece8] text-gray-500 hover:bg-gray-50 dark:border-[#35473a] dark:text-gray-300 dark:hover:bg-[#243329]">{theme === "dark" ? <Sun size={18}/> : <Moon size={18}/>}</button>
    <div className="relative">
      <button onClick={() => { setNotificationsOpen(!notificationsOpen); setProfileOpen(false); }} className="relative grid h-10 w-10 place-items-center rounded-xl border border-[#e7ece8] text-gray-500 hover:bg-gray-50 dark:border-[#35473a] dark:text-gray-300 dark:hover:bg-[#243329]"><Bell size={18}/>{requests.length > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full border-2 border-white bg-rose-500"/>}</button>
      {notificationsOpen && <div className="absolute right-0 top-12 z-50 w-80 rounded-2xl border border-[#e7ece8] bg-white p-4 shadow-xl dark:border-[#35473a] dark:bg-[#17231b]"><div className="mb-3 flex items-center justify-between"><p className="text-sm font-bold">Notificaciones</p><button onClick={() => setNotificationsOpen(false)}><X size={16}/></button></div>{requests.length ? requests.slice(0, 4).map((r) => <button key={r.id} onClick={() => go("Personal")} className="flex w-full gap-3 rounded-xl p-3 text-left hover:bg-gray-50 dark:hover:bg-[#243329]"><Clock3 size={17} className="mt-0.5 text-amber-500"/><span><b className="block text-xs">Solicitud pendiente</b><small className="text-gray-500">{r.name} solicita acceso.</small></span></button>) : <p className="py-5 text-center text-xs text-gray-400">No tienes notificaciones pendientes.</p>}</div>}
    </div>
    <div className="relative">
      <button onClick={() => { setProfileOpen(!profileOpen); setNotificationsOpen(false); }} className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-gray-50 dark:hover:bg-[#243329]"><span className="grid h-9 w-9 place-items-center rounded-full bg-[#dff1e5] text-xs font-bold text-[#087c45]">{profileName.split(" ").map((x) => x[0]).slice(0,2).join("").toUpperCase()}</span><span className="hidden text-left sm:block"><b className="block text-xs">{profileName}</b><small className="text-[10px] text-gray-500">{profileRank}</small></span><ChevronDown size={14} className="hidden text-gray-400 sm:block"/></button>
      {profileOpen && <div className="absolute right-0 top-12 z-50 w-56 rounded-2xl border border-[#e7ece8] bg-white p-2 shadow-xl dark:border-[#35473a] dark:bg-[#17231b]"><div className="border-b border-gray-100 px-3 py-2 dark:border-[#35473a]"><p className="text-xs font-bold">{profileName}</p><p className="text-[10px] text-gray-500">{profileRank}</p></div><button onClick={() => { setModal("profile"); setProfileOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-xs hover:bg-gray-50 dark:hover:bg-[#243329]"><UserRound size={15}/> Mi perfil</button><button onClick={() => { go("Configuración"); setProfileOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-xs hover:bg-gray-50 dark:hover:bg-[#243329]"><Settings size={15}/> Preferencias</button></div>}
    </div>
  </div>;

  const dashboard = <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs capitalize text-gray-500">{dateLong}</p><h1 className="mt-1 text-2xl font-bold tracking-tight">Resumen general</h1><p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Bienvenido al centro administrativo de Fleeca Security.</p></div><PrimaryButton onClick={() => openModal("employee")}><Plus size={16}/> Añadir empleado</PrimaryButton></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard title="Personal registrado" value={String(employees.length)} detail="Empleados en plantilla" icon={Users}/>
      <StatCard title="Personal activo" value={String(employees.filter((e) => e.status === "Activo").length)} detail="Disponibles en plantilla" icon={UserCheck} tone="blue"/>
      <StatCard title="Solicitudes pendientes" value={String(requests.length)} detail="Requieren aprobación" icon={Clock3} tone="amber"/>
      <StatCard title="Operaciones registradas" value={String(operations.length)} detail="Registros en el sistema" icon={ClipboardList} tone="violet"/>
    </div>
    <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
      <Panel className="p-5 md:p-6"><SectionHeading title="Distribución del personal" description="Empleados organizados por rango." action={<GhostButton onClick={() => go("Personal")}>Ver personal <ArrowUpRight size={14}/></GhostButton>}/><div className="space-y-4">{ranks.map((rank) => { const count = employees.filter((e) => e.rank === rank).length; return <div key={rank} className="flex items-center gap-3"><span className="w-28 text-xs text-gray-500">{rank}</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-[#2a3a2e]"><div className="h-full rounded-full bg-[#159653] transition-all" style={{ width: `${employees.length ? count / employees.length * 100 : 0}%` }}/></div><span className="w-5 text-right text-xs font-semibold">{count}</span></div>; })}</div></Panel>
      <Panel className="p-5 md:p-6"><SectionHeading title="Actividad reciente" description="Últimos movimientos registrados." action={<button onClick={() => go("Auditoría")} className="text-xs font-semibold text-[#087c45]">Ver todo</button>}/><div className="space-y-4">{activities.slice(0,5).map((a) => <div key={a.id} className="flex gap-3"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#eaf5ee] text-[#087c45] dark:bg-[#1d3928] dark:text-[#79d99e]"><Activity size={16}/></div><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{a.title}</p><p className="mt-1 text-[11px] text-gray-500">{a.detail}</p><p className="mt-1 text-[10px] text-gray-400">{a.date}</p></div></div>)}</div></Panel>
    </div>
    <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
      <Panel className="p-5"><SectionHeading title="Solicitudes de ingreso" description="Revisa las nuevas solicitudes del personal." action={<button onClick={() => go("Personal")} className="text-xs font-semibold text-[#087c45]">Gestionar</button>}/>{requests.length ? <div className="space-y-3">{requests.slice(0,3).map((r) => <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-[#f8faf8] p-3 dark:bg-[#202e24]"><div className="grid h-9 w-9 place-items-center rounded-full bg-white text-[#087c45] dark:bg-[#17231b]"><UserPlus size={17}/></div><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{r.name}</p><p className="text-[10px] text-gray-500">{r.username} · {r.date}</p></div><GhostButton onClick={() => approveRequest(r.id, false)}>Rechazar</GhostButton><button onClick={() => approveRequest(r.id, true)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#087c45] text-white hover:bg-[#066638]" title="Aprobar"><Check size={16}/></button></div>)}</div> : <p className="py-8 text-center text-xs text-gray-400">No hay solicitudes pendientes.</p>}</Panel>
      <Panel className="p-5"><SectionHeading title="Accesos rápidos" description="Herramientas de uso frecuente."/><div className="grid grid-cols-2 gap-3">{[{label:"Personal",icon:Users},{label:"Operaciones",icon:ClipboardList},{label:"Comunicados",icon:Megaphone},{label:"Fleeca Bot",icon:Bot}].map((a) => <button key={a.label} onClick={() => go(a.label)} className="flex items-center gap-2 rounded-xl border border-[#e8eee9] p-3 text-left text-xs font-semibold hover:border-[#b8d9c4] hover:bg-[#f7fbf8] dark:border-[#35473a] dark:hover:bg-[#203528]"><a.icon size={17} className="text-[#087c45]"/>{a.label}</button>)}</div></Panel>
    </div>
  </div>;

  const personal = <div className="space-y-5">
    <SectionHeading title="Gestión de personal" description="Administra empleados, rangos, estados y solicitudes de ingreso." action={<PrimaryButton onClick={() => openModal("employee")}><Plus size={16}/> Nuevo empleado</PrimaryButton>}/>
    <div className="grid gap-4 sm:grid-cols-3"><StatCard title="Total empleados" value={String(employees.length)} detail="Registrados" icon={Users}/><StatCard title="Activos" value={String(employees.filter((e)=>e.status==="Activo").length)} detail="En plantilla" icon={UserCheck} tone="blue"/><StatCard title="Solicitudes" value={String(requests.length)} detail="Por revisar" icon={Clock3} tone="amber"/></div>
    <Panel className="p-5"><SectionHeading title="Solicitudes de ingreso" description="Aprueba o rechaza nuevas cuentas."/><div className="space-y-3">{requests.length ? requests.map((r)=><div key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#edf0ee] p-3 dark:border-[#35473a]"><div className="grid h-10 w-10 place-items-center rounded-full bg-[#eaf5ee] text-[#087c45] dark:bg-[#1d3928]"><UserPlus size={18}/></div><div className="min-w-0 flex-1"><p className="text-xs font-bold">{r.name}</p><p className="mt-1 text-[10px] text-gray-500">{r.username} · Discord: {r.discord} · {r.date}</p></div><GhostButton onClick={()=>approveRequest(r.id,false)}>Rechazar</GhostButton><PrimaryButton onClick={()=>approveRequest(r.id,true)}><Check size={14}/> Aprobar</PrimaryButton></div>) : <p className="py-5 text-center text-xs text-gray-400">No hay solicitudes pendientes.</p>}</div></Panel>
    <Panel className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 p-5"><div><h3 className="text-sm font-bold">Directorio de empleados</h3><p className="mt-1 text-xs text-gray-500">Consulta y administra la plantilla.</p></div><div className="flex flex-wrap gap-2"><div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Buscar empleado..." className="h-9 w-48 rounded-lg border border-[#e7ece8] bg-transparent pl-8 pr-3 text-xs outline-none focus:border-[#087c45] dark:border-[#35473a]"/></div><select value={filter} onChange={(e)=>setFilter(e.target.value)} className="h-9 rounded-lg border border-[#e7ece8] bg-white px-2 text-xs dark:border-[#35473a] dark:bg-[#17231b]"><option>Todos</option><option>Activo</option><option>Ausencia</option><option>Baja de actividad</option>{ranks.map((r)=><option key={r}>{r}</option>)}</select></div></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left"><thead className="bg-[#f8faf8] text-[10px] uppercase tracking-wider text-gray-500 dark:bg-[#202e24]"><tr><th className="px-5 py-3">Empleado</th><th className="px-4 py-3">Rango</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Ingreso</th><th className="px-4 py-3">Acciones</th></tr></thead><tbody className="divide-y divide-[#edf0ee] dark:divide-[#2b3b30]">{filteredEmployees.map((e)=><tr key={e.id} className="hover:bg-[#fbfdfb] dark:hover:bg-[#1d2b21]"><td className="px-5 py-3"><button onClick={()=>setSelectedEmployee(e)} className="flex items-center gap-3 text-left"><span className="grid h-9 w-9 place-items-center rounded-full bg-[#eaf5ee] text-xs font-bold text-[#087c45] dark:bg-[#1d3928]">{e.name.split(" ").map(x=>x[0]).slice(0,2).join("")}</span><span><b className="block text-xs">{e.name}</b><small className="text-[10px] text-gray-500">@{e.username}</small></span></button></td><td className="px-4 py-3 text-xs">{e.rank}</td><td className="px-4 py-3"><Status>{e.status}</Status></td><td className="px-4 py-3 text-xs text-gray-500">{e.joined}</td><td className="px-4 py-3"><div className="flex gap-1"><button onClick={()=>setSelectedEmployee(e)} className="grid h-8 w-8 place-items-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-[#29382e]" title="Ver perfil"><Eye size={15}/></button><button onClick={()=>updateEmployeeStatus(e)} className="grid h-8 w-8 place-items-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-[#29382e]" title="Cambiar estado"><Pencil size={15}/></button><button onClick={()=>removeEmployee(e.id)} className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30" title="Dar de baja"><Trash2 size={15}/></button></div></td></tr>)}</tbody></table>{filteredEmployees.length===0&&<p className="p-8 text-center text-xs text-gray-400">No se encontraron empleados.</p>}</div>
    </Panel>
  </div>;

  const operationsPage = <div className="space-y-5"><SectionHeading title="Operaciones" description="Registro, asignación y seguimiento de operaciones." action={<PrimaryButton onClick={()=>openModal("operation")}><Plus size={16}/> Registrar operación</PrimaryButton>}/><div className="grid gap-4 sm:grid-cols-3"><StatCard title="Total operaciones" value={String(operations.length)} detail="Registradas" icon={ClipboardList}/><StatCard title="En curso" value={String(operations.filter(o=>o.status==="En curso").length)} detail="Actualmente activas" icon={Activity} tone="blue"/><StatCard title="Completadas" value={String(operations.filter(o=>o.status==="Completada").length)} detail="Finalizadas" icon={CheckCircle2} tone="green"/></div><Panel className="overflow-hidden"><div className="p-5"><SectionHeading title="Registro de operaciones" description="Listado de actividad operativa."/></div><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left"><thead className="bg-[#f8faf8] text-[10px] uppercase text-gray-500 dark:bg-[#202e24]"><tr><th className="px-5 py-3">Operación</th><th className="px-4 py-3">Tipo</th><th className="px-4 py-3">Responsable</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Fecha</th></tr></thead><tbody className="divide-y divide-[#edf0ee] dark:divide-[#2b3b30]">{operations.map(o=><tr key={o.id}><td className="px-5 py-4 text-xs font-semibold">{o.title}</td><td className="px-4 py-4 text-xs text-gray-500">{o.type}</td><td className="px-4 py-4 text-xs">{o.responsible}</td><td className="px-4 py-4"><Status>{o.status}</Status></td><td className="px-4 py-4 text-xs text-gray-500">{o.date}</td></tr>)}</tbody></table></div></Panel></div>;

  const fleetPage = <div className="space-y-5"><SectionHeading title="Flota vehicular" description="Control de vehículos, disponibilidad y asignaciones." action={<PrimaryButton onClick={()=>openModal("vehicle")}><Plus size={16}/> Añadir vehículo</PrimaryButton>}/><div className="grid gap-4 sm:grid-cols-3"><StatCard title="Vehículos" value={String(vehicles.length)} detail="En registro" icon={CarFront}/><StatCard title="Disponibles" value={String(vehicles.filter(v=>v.status==="Disponible").length)} detail="Listos para asignar" icon={CheckCircle2} tone="blue"/><StatCard title="En mantenimiento" value={String(vehicles.filter(v=>v.status==="Mantenimiento").length)} detail="Fuera de servicio" icon={Wrench} tone="amber"/></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{vehicles.map(v=><Panel key={v.id} className="p-5"><div className="flex items-start justify-between"><div className="grid h-11 w-11 place-items-center rounded-xl bg-[#eaf5ee] text-[#087c45] dark:bg-[#1d3928]"><Car size={21}/></div><Status>{v.status}</Status></div><h3 className="mt-4 text-sm font-bold">{v.name}</h3><p className="mt-1 text-xs text-gray-500">Placa: {v.plate}</p><div className="mt-4 flex items-center gap-2 border-t border-[#edf0ee] pt-3 text-xs text-gray-500 dark:border-[#2b3b30]"><UserRound size={14}/> {v.assigned}</div></Panel>)}</div></div>;

  const financePage = <div className="space-y-5"><SectionHeading title="Finanzas" description="Resumen de ingresos, gastos y movimientos registrados." action={<PrimaryButton onClick={()=>openModal("transaction")}><Plus size={16}/> Nuevo movimiento</PrimaryButton>}/><div className="grid gap-4 sm:grid-cols-3"><StatCard title="Ingresos" value={money(totalIncome)} detail="Total registrado" icon={TrendingUp}/><StatCard title="Gastos" value={money(totalExpense)} detail="Total registrado" icon={Wallet} tone="amber"/><StatCard title="Balance" value={money(totalIncome-totalExpense)} detail="Ingresos menos gastos" icon={CircleDollarSign} tone="blue"/></div><Panel className="overflow-hidden"><div className="p-5"><SectionHeading title="Movimientos financieros" description="Historial de ingresos y egresos."/></div><div className="overflow-x-auto"><table className="w-full min-w-[550px] text-left"><thead className="bg-[#f8faf8] text-[10px] uppercase text-gray-500 dark:bg-[#202e24]"><tr><th className="px-5 py-3">Concepto</th><th className="px-4 py-3">Tipo</th><th className="px-4 py-3">Importe</th><th className="px-4 py-3">Fecha</th></tr></thead><tbody className="divide-y divide-[#edf0ee] dark:divide-[#2b3b30]">{transactions.map(t=><tr key={t.id}><td className="px-5 py-4 text-xs font-semibold">{t.concept}</td><td className="px-4 py-4"><Status>{t.type}</Status></td><td className={cn("px-4 py-4 text-xs font-bold",t.type==="Ingreso"?"text-emerald-600":"text-rose-500")}>{t.type==="Ingreso"?"+":"−"}{money(t.amount)}</td><td className="px-4 py-4 text-xs text-gray-500">{t.date}</td></tr>)}</tbody></table></div></Panel></div>;

  const disciplinePage = <div className="space-y-5"><SectionHeading title="Disciplina" description="Seguimiento de incidencias y medidas internas." action={<PrimaryButton onClick={()=>openModal("incident")}><Plus size={16}/> Registrar incidencia</PrimaryButton>}/><div className="grid gap-4 sm:grid-cols-3"><StatCard title="Incidencias registradas" value={String(incidents.length)} detail="Historial disciplinario" icon={ShieldAlert}/><StatCard title="En revisión" value={String(incidents.filter(i=>i.status==="En revisión").length)} detail="Pendientes de resolución" icon={Clock3} tone="amber"/><StatCard title="Cerradas" value={String(incidents.filter(i=>i.status==="Cerrada").length)} detail="Casos finalizados" icon={CheckCircle2} tone="blue"/></div><Panel className="overflow-hidden"><div className="p-5"><SectionHeading title="Registro disciplinario" description="Incidencias, observaciones y medidas registradas."/></div>{incidents.length ? <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left"><thead className="bg-[#f8faf8] text-[10px] uppercase text-gray-500 dark:bg-[#202e24]"><tr><th className="px-5 py-3">Empleado</th><th className="px-4 py-3">Motivo</th><th className="px-4 py-3">Medida</th><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Estado</th></tr></thead><tbody className="divide-y divide-[#edf0ee] dark:divide-[#2b3b30]">{incidents.map(i=><tr key={i.id}><td className="px-5 py-4 text-xs font-semibold">{i.employee}</td><td className="px-4 py-4 text-xs">{i.reason}</td><td className="px-4 py-4 text-xs text-gray-500">{i.measure}</td><td className="px-4 py-4 text-xs text-gray-500">{i.date}</td><td className="px-4 py-4"><Status>{i.status}</Status></td></tr>)}</tbody></table></div> : <p className="p-8 text-center text-xs text-gray-400">No hay incidencias registradas.</p>}</Panel></div>;

  const noticesPage = <div className="space-y-5"><SectionHeading title="Comunicados" description="Publica anuncios y comparte información institucional." action={<PrimaryButton onClick={()=>openModal("notice")}><Plus size={16}/> Nuevo comunicado</PrimaryButton>}/><div className="grid gap-4 xl:grid-cols-2">{notices.map(n=><Panel key={n.id} className="p-5"><div className="flex items-center justify-between"><span className="rounded-full bg-[#eaf5ee] px-2.5 py-1 text-[10px] font-semibold text-[#087c45] dark:bg-[#1d3928] dark:text-[#79d99e]">Institucional</span><span className="text-[10px] text-gray-400">{n.date}</span></div><h3 className="mt-4 text-base font-bold">{n.title}</h3><p className="mt-2 text-xs leading-6 text-gray-500 dark:text-gray-400">{n.body}</p><div className="mt-5 flex items-center gap-2 border-t border-[#edf0ee] pt-3 text-[10px] text-gray-400 dark:border-[#2b3b30]"><UserRound size={13}/> Publicado por {n.author}</div></Panel>)}</div></div>;

  const botPage = <div className="space-y-5"><SectionHeading title="Fleeca Bot" description="Centro de integración y automatización con Discord."/><Panel className="overflow-hidden"><div className="bg-gradient-to-r from-[#075c35] to-[#0d8b50] p-6 text-white md:p-8"><div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-4"><div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15"><Bot size={29}/></div><div><p className="text-xs font-semibold text-white/70">ASISTENTE INSTITUCIONAL</p><h3 className="mt-1 text-xl font-bold">Fleeca Bot</h3><p className="mt-1 text-xs text-white/75">Automatización, alertas y notificaciones.</p></div></div><span className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-[11px] font-semibold">{botConnected ? "Configuración guardada" : "Sin configurar"}</span></div></div><div className="grid gap-6 p-5 md:grid-cols-2 md:p-6"><div><h3 className="text-sm font-bold">Configuración del servidor</h3><p className="mt-1 text-xs text-gray-500">Guarda los identificadores para preparar la integración.</p><div className="mt-4 space-y-4"><Field label="ID del servidor de Discord" value={botServer} onChange={setBotServer} placeholder="Ej. 123456789012345678"/><Field label="ID del canal de notificaciones" value={botChannel} onChange={setBotChannel} placeholder="Ej. 123456789012345678"/><PrimaryButton onClick={()=>{setBotConnected(Boolean(botServer.trim()&&botChannel.trim()));pushActivity("Configuración de Fleeca Bot actualizada","Se guardaron los datos del servidor.");}}><Save size={15}/> Guardar configuración</PrimaryButton></div></div><div className="rounded-xl bg-[#f8faf8] p-5 dark:bg-[#202e24]"><h3 className="text-sm font-bold">Funciones previstas</h3><div className="mt-4 space-y-3">{[{icon:Bell,title:"Notificaciones automáticas",desc:"Solicitudes, ascensos y cambios de estado."},{icon:Megaphone,title:"Comunicados",desc:"Avisos publicados desde la plataforma."},{icon:ClipboardList,title:"Operaciones",desc:"Alertas y novedades operativas."},{icon:ShieldCheck,title:"Auditoría",desc:"Registro de acciones administrativas."}].map((x)=><div key={x.title} className="flex gap-3"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-[#087c45] dark:bg-[#17231b]"><x.icon size={16}/></div><div><p className="text-xs font-semibold">{x.title}</p><p className="mt-1 text-[10px] text-gray-500">{x.desc}</p></div></div>)}</div><p className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[10px] leading-5 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Guardar estos datos no conecta todavía un bot real. La conexión segura requiere desplegar el servicio del bot y configurar sus credenciales fuera del navegador.</p></div></div></Panel></div>;

  const auditPage = <div className="space-y-5"><SectionHeading title="Auditoría" description="Historial de movimientos realizados en esta plataforma." action={<GhostButton onClick={()=>{const rows=activities.map(a=>`${a.date} | ${a.title} | ${a.detail}`).join("\n");const blob=new Blob([rows],{type:"text/plain"});const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="fleeca-auditoria.txt";link.click();URL.revokeObjectURL(url);}}><Download size={14}/> Exportar</GhostButton>}/><Panel className="overflow-hidden"><div className="divide-y divide-[#edf0ee] dark:divide-[#2b3b30]">{activities.map(a=><div key={a.id} className="flex gap-3 p-4"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#eaf5ee] text-[#087c45] dark:bg-[#1d3928]"><History size={16}/></div><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{a.title}</p><p className="mt-1 text-xs text-gray-500">{a.detail}</p></div><span className="whitespace-nowrap text-[10px] text-gray-400">{a.date}</span></div>)}</div>{activities.length===0&&<p className="p-8 text-center text-xs text-gray-400">Todavía no hay movimientos registrados.</p>}</Panel></div>;

  const settingsPage = <div className="space-y-5"><SectionHeading title="Configuración" description="Preferencias de la plataforma, jerarquía y permisos."/><div className="grid gap-5 xl:grid-cols-2"><Panel className="p-5"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-[#eaf5ee] text-[#087c45] dark:bg-[#1d3928]"><Shield size={19}/></div><div><h3 className="text-sm font-bold">Jerarquía institucional</h3><p className="text-xs text-gray-500">Orden oficial de rangos.</p></div></div><div className="mt-5 space-y-2">{ranks.map((r,i)=><div key={r} className="flex items-center gap-3 rounded-lg bg-[#f8faf8] px-3 py-2.5 dark:bg-[#202e24]"><span className="w-6 text-xs font-bold text-gray-400">{String(i+1).padStart(2,"0")}</span><span className="text-xs font-semibold">{r}</span></div>)}</div></Panel><Panel className="p-5"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40"><Settings size={19}/></div><div><h3 className="text-sm font-bold">Preferencias</h3><p className="text-xs text-gray-500">Personaliza tu experiencia.</p></div></div><div className="mt-5 space-y-4"><div className="flex items-center justify-between rounded-xl bg-[#f8faf8] p-4 dark:bg-[#202e24]"><div><p className="text-xs font-semibold">Apariencia</p><p className="mt-1 text-[10px] text-gray-500">Alternar tema claro u oscuro.</p></div><GhostButton onClick={toggleTheme}>{theme==="dark"?<Sun size={15}/>:<Moon size={15}/>} {theme==="dark"?"Modo oscuro":"Modo claro"}</GhostButton></div><div className="rounded-xl bg-[#f8faf8] p-4 dark:bg-[#202e24]"><p className="text-xs font-semibold">Permisos por rango</p><p className="mt-1 text-[10px] leading-5 text-gray-500">La matriz de permisos se habilitará al conectar autenticación y roles en el servidor. La interfaz no debe conceder privilegios por sí sola.</p></div><div className="rounded-xl bg-[#f8faf8] p-4 dark:bg-[#202e24]"><p className="text-xs font-semibold">Versión de la plataforma</p><p className="mt-1 text-[10px] text-gray-500">Fleeca Security · v1.1.0 · Entorno de desarrollo</p></div></div></Panel></div></div>;

  const content: Record<string, ReactNode> = {
    Dashboard: dashboard, Personal: personal, Operaciones: operationsPage, Flota: fleetPage,
    Finanzas: financePage, Disciplina: disciplinePage, Comunicados: noticesPage,
    "Fleeca Bot": botPage, Auditoría: auditPage, Configuración: settingsPage,
  };

  return <div className="min-h-screen bg-[#f6f9f7] text-[#202923] dark:bg-[#101a14] dark:text-[#e8f1eb]">
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[258px] flex-col border-r border-[#e7eee9] bg-white dark:border-[#29382e] dark:bg-[#17231b] lg:flex">
      <div className="flex h-[82px] items-center gap-3 border-b border-[#edf0ee] px-6 dark:border-[#29382e]"><div className="grid h-11 w-11 place-items-center rounded-xl bg-[#087c45] text-white"><ShieldCheck size={25}/></div><div><h1 className="text-[18px] font-extrabold tracking-[0.12em] text-[#087c45]">FLEECA</h1><p className="text-[10px] font-semibold tracking-[0.24em] text-gray-500">SECURITY</p></div></div>
      <div className="flex-1 overflow-y-auto px-4 py-6">{["GENERAL","GESTIÓN","COMUNICACIÓN","SISTEMA"].map((group)=><div key={group} className="mb-6"><p className="mb-2 px-3 text-[10px] font-bold tracking-[0.17em] text-gray-400">{group}</p><nav className="space-y-1">{nav.filter((n)=>n.group===group).map(navButton)}</nav></div>)}</div>
      <div className="border-t border-[#edf0ee] p-4 dark:border-[#29382e]"><button onClick={()=>setModal("profile")} className="flex w-full items-center gap-3 rounded-xl bg-[#f7f9f8] p-3 text-left dark:bg-[#202e24]"><span className="grid h-9 w-9 place-items-center rounded-full bg-[#d9eee1] text-[#087c45]"><UserRound size={17}/></span><span className="min-w-0 flex-1"><b className="block truncate text-xs">{profileName}</b><small className="text-[10px] text-gray-500">{profileRank}</small></span><ChevronDown size={15} className="text-gray-400"/></button><p className="mt-4 text-center text-[10px] text-gray-400">FLEECA SECURITY · v1.1.0</p></div>
    </aside>

    {mobileOpen && <div className="fixed inset-0 z-40 lg:hidden"><button onClick={()=>setMobileOpen(false)} className="absolute inset-0 bg-black/40" aria-label="Cerrar menú"/><aside className="absolute inset-y-0 left-0 flex w-[285px] flex-col bg-white p-5 dark:bg-[#17231b]"><div className="mb-7 flex items-center justify-between"><b className="tracking-widest text-[#087c45]">FLEECA SECURITY</b><button onClick={()=>setMobileOpen(false)}><X size={20}/></button></div><nav className="space-y-1">{nav.map(navButton)}</nav></aside></div>}

    <main className="lg:pl-[258px]"><header className="sticky top-0 z-20 flex h-[82px] items-center justify-between border-b border-[#e7eee9] bg-white/95 px-4 backdrop-blur-xl dark:border-[#29382e] dark:bg-[#17231b]/95 md:px-8"><div className="flex min-w-0 items-center gap-3"><button onClick={()=>setMobileOpen(true)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-[#29382e] lg:hidden"><Menu size={20}/></button><div className="min-w-0"><p className="text-[10px] font-semibold tracking-wider text-gray-400">FLEECA SECURITY / INSTITUCIONAL</p><h2 className="mt-1 truncate text-base font-bold">{section}</h2></div></div><div className="flex items-center gap-2"><div className="relative hidden md:block"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"/><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Buscar módulo..." className="h-10 w-48 rounded-xl border border-[#e7ece8] bg-[#fbfcfb] pl-9 pr-3 text-xs outline-none focus:border-[#087c45] dark:border-[#35473a] dark:bg-[#101a14]"/></div>{search&&<div className="absolute right-36 top-[70px] z-50 w-56 rounded-xl border border-[#e7ece8] bg-white p-2 shadow-xl dark:border-[#35473a] dark:bg-[#17231b]">{filteredNav.map((n)=>{const Icon=n.icon;return <button key={n.label} onClick={()=>go(n.label)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs hover:bg-gray-50 dark:hover:bg-[#243329]"><Icon size={15}/>{n.label}</button>})}{filteredNav.length===0&&<p className="p-3 text-xs text-gray-400">Sin resultados.</p>}</div>}{headerActions}</div></header>
      <div className="mx-auto max-w-[1550px] space-y-6 p-4 md:p-8">{content[section]}<footer className="flex flex-wrap justify-between gap-2 border-t border-[#e7eee9] pt-5 text-[10px] text-gray-400 dark:border-[#29382e]"><span>Fleeca Security · Plataforma institucional</span><span>GTAHub RP · v1.1.0</span></footer></div></main>

    {selectedEmployee && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"><div className="w-full max-w-lg rounded-2xl border border-[#e7ece8] bg-white p-6 shadow-2xl dark:border-[#35473a] dark:bg-[#17231b]"><div className="flex items-start justify-between"><div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-full bg-[#eaf5ee] font-bold text-[#087c45] dark:bg-[#1d3928]">{selectedEmployee.name.split(" ").map(x=>x[0]).slice(0,2).join("")}</span><div><h3 className="font-bold">{selectedEmployee.name}</h3><p className="text-xs text-gray-500">@{selectedEmployee.username}</p></div></div><button onClick={()=>setSelectedEmployee(null)}><X size={19}/></button></div><div className="mt-6 grid grid-cols-2 gap-3">{[["Rango",selectedEmployee.rank],["Estado",selectedEmployee.status],["Ingreso",selectedEmployee.joined],["Discord",selectedEmployee.discord]].map(([k,v])=><div key={k} className="rounded-xl bg-[#f8faf8] p-3 dark:bg-[#202e24]"><p className="text-[10px] text-gray-500">{k}</p><p className="mt-1 text-xs font-semibold">{v}</p></div>)}</div><div className="mt-5 flex justify-end gap-2"><GhostButton onClick={()=>updateEmployeeStatus(selectedEmployee)}>Cambiar estado</GhostButton><PrimaryButton onClick={()=>removeEmployee(selectedEmployee.id)}><Trash2 size={14}/> Dar de baja</PrimaryButton></div></div></div>}

    {modal && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"><div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#e7ece8] bg-white p-6 shadow-2xl dark:border-[#35473a] dark:bg-[#17231b]"><div className="mb-5 flex items-start justify-between"><div><h2 className="text-lg font-bold">{modal==="employee"?"Añadir empleado":modal==="operation"?"Registrar operación":modal==="notice"?"Publicar comunicado":modal==="vehicle"?"Registrar vehículo":modal==="transaction"?"Nuevo movimiento":modal==="incident"?"Registrar incidencia": "Mi perfil"}</h2><p className="mt-1 text-xs text-gray-500">Completa la información solicitada.</p></div><button onClick={()=>setModal(null)} className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-[#29382e]"><X size={18}/></button></div>
      {modal==="profile" ? <form onSubmit={(e)=>{e.preventDefault();setProfileName(form.name||profileName);setProfileRank(form.rank||profileRank);setModal(null);pushActivity("Perfil actualizado","Se modificó la información del administrador.");}} className="space-y-4"><Field label="Nombre visible" value={form.name??profileName} onChange={(v)=>setForm({...form,name:v})}/><label className="block"><span className="mb-1.5 block text-xs font-semibold text-gray-600 dark:text-gray-300">Rango</span><select value={form.rank??profileRank} onChange={(e)=>setForm({...form,rank:e.target.value})} className="h-10 w-full rounded-xl border border-[#e3eae5] bg-white px-3 text-sm dark:border-[#35473a] dark:bg-[#101a14]">{ranks.map(r=><option key={r}>{r}</option>)}</select></label><div className="flex justify-end"><PrimaryButton type="submit"><Save size={14}/> Guardar perfil</PrimaryButton></div></form> :
      <form onSubmit={submitForm} className="space-y-4">
        {modal==="employee" && <><Field label="Nombre completo" value={form.name||""} onChange={(v)=>setForm({...form,name:v})} placeholder="Nombre del empleado" required/><Field label="Usuario" value={form.username||""} onChange={(v)=>setForm({...form,username:v})} placeholder="usuario.apellido" required/><Field label="Usuario de Discord" value={form.discord||""} onChange={(v)=>setForm({...form,discord:v})} placeholder="Usuario de Discord"/><label className="block"><span className="mb-1.5 block text-xs font-semibold">Rango inicial</span><select value={form.rank||"En Prácticas"} onChange={(e)=>setForm({...form,rank:e.target.value})} className="h-10 w-full rounded-xl border border-[#e3eae5] bg-white px-3 text-sm dark:border-[#35473a] dark:bg-[#101a14]">{ranks.map(r=><option key={r}>{r}</option>)}</select></label></>}
        {modal==="operation" && <><Field label="Nombre de la operación" value={form.title||""} onChange={(v)=>setForm({...form,title:v})} placeholder="Ej. Escolta ejecutiva" required/><Field label="Tipo" value={form.type||""} onChange={(v)=>setForm({...form,type:v})} placeholder="Escolta, vigilancia, transporte..."/><label className="block"><span className="mb-1.5 block text-xs font-semibold">Responsable</span><select value={form.responsible||""} onChange={(e)=>setForm({...form,responsible:e.target.value})} className="h-10 w-full rounded-xl border border-[#e3eae5] bg-white px-3 text-sm dark:border-[#35473a] dark:bg-[#101a14]"><option value="">Seleccionar responsable</option>{employees.map(e=><option key={e.id}>{e.name}</option>)}</select></label></>}
        {modal==="notice" && <><Field label="Título del comunicado" value={form.title||""} onChange={(v)=>setForm({...form,title:v})} placeholder="Título" required/><label className="block"><span className="mb-1.5 block text-xs font-semibold">Contenido</span><textarea required value={form.body||""} onChange={(e)=>setForm({...form,body:e.target.value})} rows={5} className="w-full rounded-xl border border-[#e3eae5] bg-white p-3 text-sm outline-none focus:border-[#087c45] dark:border-[#35473a] dark:bg-[#101a14]"/></label></>}
        {modal==="vehicle" && <><Field label="Nombre del vehículo" value={form.name||""} onChange={(v)=>setForm({...form,name:v})} placeholder="SUV de seguridad" required/><Field label="Placa / identificador" value={form.plate||""} onChange={(v)=>setForm({...form,plate:v})} placeholder="FS-004" required/><Field label="Responsable asignado" value={form.assigned||""} onChange={(v)=>setForm({...form,assigned:v})} placeholder="Sin asignar"/><label className="block"><span className="mb-1.5 block text-xs font-semibold">Estado</span><select value={form.status||"Disponible"} onChange={(e)=>setForm({...form,status:e.target.value})} className="h-10 w-full rounded-xl border border-[#e3eae5] bg-white px-3 text-sm dark:border-[#35473a] dark:bg-[#101a14]"><option>Disponible</option><option>En servicio</option><option>Mantenimiento</option></select></label></>}
        {modal==="incident" && <><label className="block"><span className="mb-1.5 block text-xs font-semibold">Empleado</span><select required value={form.employee||""} onChange={(e)=>setForm({...form,employee:e.target.value})} className="h-10 w-full rounded-xl border border-[#e3eae5] bg-white px-3 text-sm dark:border-[#35473a] dark:bg-[#101a14]"><option value="">Seleccionar empleado</option>{employees.map(e=><option key={e.id}>{e.name}</option>)}</select></label><Field label="Motivo / descripción" value={form.reason||""} onChange={(v)=>setForm({...form,reason:v})} placeholder="Describe la incidencia" required/><Field label="Medida o seguimiento" value={form.measure||""} onChange={(v)=>setForm({...form,measure:v})} placeholder="Pendiente de revisión"/></>}
        {modal==="transaction" && <><Field label="Concepto" value={form.concept||""} onChange={(v)=>setForm({...form,concept:v})} placeholder="Concepto del movimiento" required/><label className="block"><span className="mb-1.5 block text-xs font-semibold">Tipo</span><select value={form.type||"Ingreso"} onChange={(e)=>setForm({...form,type:e.target.value})} className="h-10 w-full rounded-xl border border-[#e3eae5] bg-white px-3 text-sm dark:border-[#35473a] dark:bg-[#101a14]"><option>Ingreso</option><option>Gasto</option></select></label><Field label="Importe" type="number" value={form.amount||""} onChange={(v)=>setForm({...form,amount:v})} placeholder="0" required/></>}
        <div className="flex justify-end gap-2 border-t border-[#edf0ee] pt-4 dark:border-[#2b3b30]"><GhostButton onClick={()=>setModal(null)}>Cancelar</GhostButton><PrimaryButton type="submit"><Save size={14}/> Guardar</PrimaryButton></div>
      </form>}
    </div></div>}
  </div>;
}