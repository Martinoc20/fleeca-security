// Ruta: solo enruta. La lógica está en controllers/operaciones.controller.ts
import * as operacionesController from "@/controllers/operaciones.controller";

export const GET = operacionesController.list;
export const POST = operacionesController.create;
