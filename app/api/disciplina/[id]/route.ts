// Ruta: solo enruta. La lógica está en controllers/disciplina.controller.ts
import * as disciplinaController from "@/controllers/disciplina.controller";

export const PATCH = disciplinaController.update;
export const DELETE = disciplinaController.remove;
