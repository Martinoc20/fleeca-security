// Constantes compartidas entre cliente y servidor (sin dependencias de servidor).

export const RANKS = [
  "Cúpula", "CEO", "Director", "Sub Director", "Coordinador", "Supervisor", "RRHH",
  "Oficial III", "Oficial II", "Oficial I", "En Prácticas",
] as const;
export type RankName = (typeof RANKS)[number];

export const PERMISSIONS = {
  "personal.ver": "Ver directorio de personal",
  "personal.crear": "Registrar empleados",
  "personal.editar": "Editar información de empleados",
  "personal.eliminar": "Eliminar empleados",
  "personal.rangos": "Cambiar rangos",
  "personal.estados": "Cambiar estados laborales",
  "cuentas.gestionar": "Aprobar, rechazar, suspender y vincular cuentas",
  "operaciones.ver": "Ver operaciones",
  "operaciones.gestionar": "Crear y administrar operaciones",
  "actividades.ver": "Consultar actividades realizadas",
  "actividades.gestionar": "Registrar y administrar actividades",
  "encargos.ver": "Consultar encargos",
  "encargos.gestionar": "Crear y administrar encargos",
  "vehiculos.ver": "Ver vehículos",
  "vehiculos.gestionar": "Registrar y administrar vehículos",
  "finanzas.ver": "Ver finanzas",
  "finanzas.gestionar": "Registrar y administrar movimientos",
  "disciplina.ver": "Consultar registros disciplinarios",
  "disciplina.gestionar": "Registrar y administrar novedades disciplinarias",
  "comunicados.gestionar": "Crear, editar, publicar y eliminar comunicados",
  "roadmap.gestionar": "Revisar propuestas y administrar el Roadmap",
  "academy.gestionar": "Administrar cursos, sesiones e instructores de Fleeca Academy",
  "departments.view": "Consultar departamentos internos",
  "departments.manage": "Administrar departamentos e integrantes",
  "calendar.view": "Consultar calendario institucional",
  "calendar.manage": "Crear y administrar eventos institucionales",
  "solicitudes.revisar": "Revisar solicitudes de ausencia y baja",
  "rrhh.gestionar": "Herramientas de RRHH y candidatos",
  "bot.gestionar": "Configurar Fleeca Bot",
  "auditoria.ver": "Consultar auditoría",
  "configuracion.gestionar": "Configuración general y matriz de permisos",
} as const;
export type Permission = keyof typeof PERMISSIONS;

export const INSTRUCTOR_TYPES = {
  taser: "Instructor de Taser",
  porra: "Instructor de porra",
  rrhh: "Instructor de RRHH",
  administrativo: "Instructor administrativo",
} as const;
export type InstructorType = keyof typeof INSTRUCTOR_TYPES;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const PERMISSION_GROUPS: { label: string; permissions: Permission[] }[] = [
  { label: "Personal", permissions: ["personal.ver", "personal.crear", "personal.editar", "personal.eliminar", "personal.rangos", "personal.estados", "cuentas.gestionar"] },
  { label: "Operaciones, actividades y vehículos", permissions: ["operaciones.ver", "operaciones.gestionar", "actividades.ver", "actividades.gestionar", "encargos.ver", "encargos.gestionar", "vehiculos.ver", "vehiculos.gestionar"] },
  { label: "Finanzas y disciplina", permissions: ["finanzas.ver", "finanzas.gestionar", "disciplina.ver", "disciplina.gestionar"] },
  { label: "Comunicación y RRHH", permissions: ["comunicados.gestionar", "solicitudes.revisar", "rrhh.gestionar"] },
  { label: "Roadmap", permissions: ["roadmap.gestionar"] },
  { label: "Fleeca Academy", permissions: ["academy.gestionar"] },
  { label: "Departamentos y calendario", permissions: ["departments.view", "departments.manage", "calendar.view", "calendar.manage"] },
  { label: "Sistema", permissions: ["bot.gestionar", "auditoria.ver", "configuracion.gestionar"] },
];

const BASE: Permission[] = ["personal.ver", "operaciones.ver", "actividades.ver", "encargos.ver", "vehiculos.ver", "departments.view", "calendar.view"];
const MANDO_MEDIO: Permission[] = [
  ...BASE, "personal.crear", "personal.editar", "personal.estados",
  "operaciones.gestionar", "actividades.gestionar", "encargos.gestionar", "vehiculos.gestionar", "finanzas.ver", "departments.manage", "calendar.manage",
  "disciplina.ver", "disciplina.gestionar", "comunicados.gestionar", "solicitudes.revisar", "rrhh.gestionar",
];

export const DEFAULT_RANK_PERMISSIONS: Record<RankName, Permission[]> = {
  "Cúpula": ALL_PERMISSIONS,
  CEO: ALL_PERMISSIONS,
  Director: ALL_PERMISSIONS.filter((p) => p !== "configuracion.gestionar"),
  "Sub Director": [...MANDO_MEDIO, "personal.rangos", "cuentas.gestionar", "finanzas.gestionar", "auditoria.ver"],
  Coordinador: MANDO_MEDIO,
  Supervisor: [...BASE, "personal.estados", "operaciones.gestionar", "actividades.gestionar", "encargos.gestionar", "vehiculos.gestionar", "disciplina.ver", "disciplina.gestionar", "solicitudes.revisar"],
  RRHH: ["personal.ver", "personal.crear", "personal.editar", "personal.estados", "cuentas.gestionar", "disciplina.ver", "disciplina.gestionar", "solicitudes.revisar", "rrhh.gestionar", "comunicados.gestionar", "departments.view", "calendar.view"],
  "Oficial III": BASE, "Oficial II": BASE, "Oficial I": BASE, "En Prácticas": ["personal.ver", "operaciones.ver", "departments.view", "calendar.view"],
};

export const ACCOUNT_STATUS = { pendiente: "Pendiente", aprobada: "Aprobada", rechazada: "Rechazada", suspendida: "Suspendida" } as const;
export type AccountStatus = keyof typeof ACCOUNT_STATUS;
export const EMPLOYEE_STATUS = { activo: "Activo", ausencia: "Ausencia", baja_actividad: "Baja de actividad" } as const;
export type EmployeeStatus = keyof typeof EMPLOYEE_STATUS;
export const OPERATION_STATUS = { programada: "Programada", en_curso: "En curso", completada: "Completada", cancelada: "Cancelada" } as const;
export type OperationStatus = keyof typeof OPERATION_STATUS;
export const OPERATION_TYPES = ["Escolta", "Vigilancia", "Transporte de valores", "Patrullaje", "Evento", "Otro"] as const;
export const VEHICLE_STATUS = { disponible: "Disponible", en_servicio: "En servicio", mantenimiento: "Mantenimiento", fuera_servicio: "Fuera de servicio" } as const;
export type VehicleStatus = keyof typeof VEHICLE_STATUS;
export const VEHICLE_TYPES = ["SUV", "Sedán", "Furgón blindado", "Motocicleta", "Camioneta", "Otro"] as const;
export const TRANSACTION_TYPES = { ingreso: "Ingreso", gasto: "Gasto" } as const;
export type TransactionType = keyof typeof TRANSACTION_TYPES;
export const TRANSACTION_CATEGORIES = ["Servicios", "Salarios", "Vehículos", "Equipamiento", "Mantenimiento", "Bonificaciones", "Multas", "Otros"] as const;
export const DISCIPLINE_TYPES = { observacion: "Observación", advertencia: "Advertencia", sancion: "Sanción", suspension: "Suspensión temporal", reconocimiento: "Reconocimiento" } as const;
export type DisciplineType = keyof typeof DISCIPLINE_TYPES;
export const DISCIPLINE_STATUS = { abierta: "Abierta", en_revision: "En revisión", cerrada: "Cerrada" } as const;
export type DisciplineStatus = keyof typeof DISCIPLINE_STATUS;
export const NOTICE_STATUS = { borrador: "Borrador", publicado: "Publicado" } as const;
export type NoticeStatus = keyof typeof NOTICE_STATUS;
export const REQUEST_TYPES = { ausencia: "Ausencia", baja_actividad: "Baja de actividad" } as const;
export type RequestType = keyof typeof REQUEST_TYPES;
export const REQUEST_STATUS = { pendiente: "Pendiente", aprobada: "Aprobada", rechazada: "Rechazada", cancelada: "Cancelada" } as const;
export type RequestStatus = keyof typeof REQUEST_STATUS;
export const PROPOSAL_CATEGORIES = { nueva_funcion: "Nueva función", mejora: "Mejora existente", automatizacion: "Automatización", diseno: "Diseño", otra: "Otra" } as const;
export type ProposalCategory = keyof typeof PROPOSAL_CATEGORIES;
export const PROPOSAL_STATUS = { pendiente: "Pendiente", revision: "En revisión", aprobada: "Aprobada", rechazada: "Rechazada", implementada: "Implementada" } as const;
export type ProposalStatus = keyof typeof PROPOSAL_STATUS;
export const CANDIDATE_STATUS = { nuevo: "Nuevo", entrevista: "En entrevista", aprobado: "Aprobado", rechazado: "Rechazado", contratado: "Contratado" } as const;
export type CandidateStatus = keyof typeof CANDIDATE_STATUS;

export const ATTACHMENT_MIME = {
  "image/png": "PNG", "image/jpeg": "JPG", "image/webp": "WEBP", "image/gif": "GIF",
  "application/pdf": "PDF", "text/plain": "TXT",
} as const;
export const IMAGE_MIME = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
export const MAX_ATTACHMENTS = 4;
export const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;
export const MAX_TOTAL_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

export function label<T extends Record<string, string>>(map: T, key: string | null | undefined): string {
  if (!key) return "—";
  return (map as Record<string, string>)[key] ?? key;
}
