// Ruta: solo enruta. La lógica está en controllers/disciplina.controller.ts
import * as disciplinaController from "@/controllers/disciplina.controller";

export const GET = disciplinaController.list;
export const POST = disciplinaController.create;
