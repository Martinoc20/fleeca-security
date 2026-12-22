// Ruta: solo enruta. La lógica está en controllers/cuentas.controller.ts
import * as cuentasController from "@/controllers/cuentas.controller";

export const GET = cuentasController.list;
