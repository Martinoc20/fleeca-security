// Ruta: solo enruta. La lógica está en controllers/vehiculos.controller.ts
import * as vehiculosController from "@/controllers/vehiculos.controller";

export const GET = vehiculosController.list;
export const POST = vehiculosController.create;
