import "server-only";
import { ALL_PERMISSIONS } from "@/lib/constants";
import type { Viewer } from "@/lib/permissions";

/** Identidad técnica única para el entorno privado Fleeca Lab. */
export const LAB_SYSTEM_USER_ID = "fleeca-lab-system";
export function getLabViewer(): Viewer {
  return {
    userId: LAB_SYSTEM_USER_ID,
    username: "fleeca-lab",
    name: "Fleeca Lab",
    accountStatus: "aprobada",
    isSuperAdmin: true,
    employee: null,
    permissions: ALL_PERMISSIONS.filter((permission) => permission !== "cuentas.gestionar"),
  };
}
