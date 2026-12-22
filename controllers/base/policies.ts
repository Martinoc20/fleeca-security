import "server-only";
import { forbidden, notFound } from "@/lib/errors";
import { canActOnRank, type Viewer } from "@/models/viewer.model";
import { getEmployeeWithRank } from "@/models/employee.model";

/** Carga el empleado y comprueba la regla jerárquica para el usuario actual. */
export async function loadManageableEmployee(viewer: Viewer, id: string, opts: { allowSelf?: boolean } = {}) {
  const emp = await getEmployeeWithRank(id);
  if (!emp) throw notFound("Empleado no encontrado.");
  const isSelf = viewer.employee?.id === emp.id;
  if (isSelf && opts.allowSelf) return emp;
  if (isSelf && !viewer.isSuperAdmin) throw forbidden("No puedes realizar esta acción sobre tu propia ficha.");
  if (!canActOnRank(viewer, emp.rankPosition)) throw forbidden("Solo puedes gestionar personal de rango inferior al tuyo.");
  return emp;
}

