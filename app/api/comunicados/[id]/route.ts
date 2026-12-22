// Ruta: solo enruta. La lógica está en controllers/comunicados.controller.ts
import * as comunicadosController from "@/controllers/comunicados.controller";

export const PATCH = comunicadosController.update;
export const DELETE = comunicadosController.remove;
