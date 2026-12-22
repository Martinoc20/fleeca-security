/**
 * Usuario actual y reglas de permisos. Son funciones puras (sin base de datos):
 * las usan modelos, controladores y vistas por igual.
 */
import type { AccountStatus, EmployeeStatus, Permission } from "@/lib/constants";

export type ViewerEmployee = {
  id: string;
  fullName: string;
  rankId: number;
  rankName: string;
  rankPosition: number;
  status: EmployeeStatus;
  photoFileId: string | null;
};

export type Viewer = {
  userId: string;
  username: string;
  name: string;
  accountStatus: AccountStatus;
  isSuperAdmin: boolean;
  employee: ViewerEmployee | null;
  permissions: Permission[];
};

export function can(viewer: Viewer | null | undefined, permission: Permission) {
  return !!viewer && viewer.accountStatus === "aprobada" && viewer.permissions.includes(permission);
}

/**
 * Regla jerárquica: solo se puede actuar sobre rangos inferiores al propio.
 * La Cúpula (posición 1) y el superadministrador pueden actuar sobre cualquiera.
 */
export function canActOnRank(viewer: Viewer, targetPosition: number) {
  if (viewer.isSuperAdmin) return true;
  if (!viewer.employee) return false;
  if (viewer.employee.rankPosition === 1) return true;
  return viewer.employee.rankPosition < targetPosition;
}
