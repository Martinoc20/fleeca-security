// Ruta: solo enruta. La lógica está en controllers/solicitudes.controller.ts
import * as solicitudesController from "@/controllers/solicitudes.controller";

export const GET = solicitudesController.list;
export const POST = solicitudesController.create;
