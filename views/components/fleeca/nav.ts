import {
  LayoutDashboard, Users, ClipboardList, ClipboardCheck, BriefcaseBusiness, CarFront, Wallet,
  ShieldAlert, Megaphone, History, Settings, Bot, FolderOpen, UserSearch,
  GraduationCap, Building2, CalendarDays, type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/lib/constants";

export type NavItem = { label: string; href: string; icon: LucideIcon; group: string; permission?: Permission };
export const NAV_GROUPS = ["GENERAL", "GESTIÓN", "FLEECA ACADEMY", "EMPLEADOS", "COMUNICACIÓN", "SISTEMA"] as const;
export const NAV: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard, group: "GENERAL" },
  { label: "Calendario", href: "/calendario", icon: CalendarDays, group: "GENERAL", permission: "calendar.view" },
  { label: "Personal", href: "/personal", icon: Users, group: "GESTIÓN", permission: "personal.ver" },
  { label: "Divisiones", href: "/divisiones", icon: Building2, group: "GESTIÓN" },
  { label: "Departamentos", href: "/departamentos", icon: Building2, group: "GESTIÓN", permission: "departments.view" },
  { label: "Operaciones", href: "/operaciones", icon: ClipboardList, group: "GESTIÓN", permission: "operaciones.ver" },
  { label: "Actividades", href: "/actividades", icon: ClipboardCheck, group: "GESTIÓN", permission: "actividades.ver" },
  { label: "Encargos", href: "/encargos", icon: BriefcaseBusiness, group: "GESTIÓN", permission: "encargos.ver" },
  { label: "Vehículos", href: "/vehiculos", icon: CarFront, group: "GESTIÓN", permission: "vehiculos.ver" },
  { label: "Finanzas", href: "/finanzas", icon: Wallet, group: "GESTIÓN", permission: "finanzas.ver" },
  { label: "Disciplina", href: "/disciplina", icon: ShieldAlert, group: "GESTIÓN", permission: "disciplina.ver" },
  { label: "Recursos", href: "/recursos", icon: FolderOpen, group: "EMPLEADOS" },
  { label: "Fleeca Academy", href: "/academy", icon: GraduationCap, group: "FLEECA ACADEMY" },
  { label: "RRHH", href: "/rrhh", icon: UserSearch, group: "EMPLEADOS", permission: "rrhh.gestionar" },
  { label: "Comunicados", href: "/comunicados", icon: Megaphone, group: "COMUNICACIÓN" },
  { label: "Fleeca Bot", href: "/fleeca-bot", icon: Bot, group: "SISTEMA", permission: "bot.gestionar" },
  { label: "Auditoría", href: "/auditoria", icon: History, group: "SISTEMA", permission: "auditoria.ver" },
  { label: "Configuración", href: "/configuracion", icon: Settings, group: "SISTEMA", permission: "configuracion.gestionar" },
];
export const EXTRA_TITLES: { href: string; label: string; icon: LucideIcon }[] = [

];
