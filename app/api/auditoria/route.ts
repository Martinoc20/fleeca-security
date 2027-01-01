// Ruta: solo enruta. La lógica está en controllers/auditoria.controller.ts
import * as auditoriaController from "@/controllers/auditoria.controller";

export const GET = auditoriaController.list;
