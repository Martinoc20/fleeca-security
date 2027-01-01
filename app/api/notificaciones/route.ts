// Ruta: solo enruta. La lógica está en controllers/notificaciones.controller.ts
import * as notificacionesController from "@/controllers/notificaciones.controller";

export const GET = notificacionesController.list;
export const PATCH = notificacionesController.read;
export const DELETE = notificacionesController.clear;
