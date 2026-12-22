// Ruta: solo enruta. La lógica está en controllers/rrhh.controller.ts
import * as rrhhController from "@/controllers/rrhh.controller";

export const GET = rrhhController.listQuestions;
export const POST = rrhhController.createQuestion;
