// Ruta: solo enruta. La lógica está en controllers/configuracion.controller.ts
import * as configuracionController from "@/controllers/configuracion.controller";

export const GET = configuracionController.listPermissions;
export const PUT = configuracionController.updatePermissions;
