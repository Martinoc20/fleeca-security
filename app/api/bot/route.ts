// Ruta: solo enruta. La lógica está en controllers/bot.controller.ts
import * as botController from "@/controllers/bot.controller";

export const GET = botController.show;
export const PUT = botController.update;
export const POST = botController.test;
