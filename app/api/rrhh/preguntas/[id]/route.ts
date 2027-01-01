// Ruta: solo enruta. La lógica está en controllers/rrhh.controller.ts
import * as rrhhController from "@/controllers/rrhh.controller";

export const PATCH = rrhhController.updateQuestion;
export const DELETE = rrhhController.deleteQuestion;
