// Ruta: solo enruta. La lógica está en controllers/empleados.controller.ts
import * as empleadosController from "@/controllers/empleados.controller";

export const GET = empleadosController.show;
export const PATCH = empleadosController.update;
export const DELETE = empleadosController.remove;
