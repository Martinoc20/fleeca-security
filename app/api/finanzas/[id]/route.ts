// Ruta: solo enruta. La lógica está en controllers/finanzas.controller.ts
import * as finanzasController from "@/controllers/finanzas.controller";

export const PATCH = finanzasController.update;
export const DELETE = finanzasController.remove;
