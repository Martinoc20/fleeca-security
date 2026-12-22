// Ruta: solo enruta. La lógica está en controllers/finanzas.controller.ts
import * as finanzasController from "@/controllers/finanzas.controller";

export const GET = finanzasController.list;
export const POST = finanzasController.create;
