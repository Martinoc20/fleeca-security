// Ruta: solo enruta. La lógica está en controllers/operaciones.controller.ts
import * as operacionesController from "@/controllers/operaciones.controller";

export const PATCH = operacionesController.update;
export const DELETE = operacionesController.remove;
