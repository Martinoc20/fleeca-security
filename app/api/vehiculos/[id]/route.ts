// Ruta: solo enruta. La lógica está en controllers/vehiculos.controller.ts
import * as vehiculosController from "@/controllers/vehiculos.controller";

export const PATCH = vehiculosController.update;
export const DELETE = vehiculosController.remove;
