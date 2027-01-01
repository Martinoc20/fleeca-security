// Ruta: solo enruta. La lógica está en controllers/comunicados.controller.ts
import * as comunicadosController from "@/controllers/comunicados.controller";

export const GET = comunicadosController.list;
export const POST = comunicadosController.create;
