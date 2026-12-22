/** Errores con código HTTP. Los usan modelos y controladores; el controlador los convierte en respuesta. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const unauthorized = () => new HttpError(401, "Debes iniciar sesión.");
export const forbidden = (msg = "No tienes permisos para realizar esta acción.") => new HttpError(403, msg);
export const notFound = (msg = "Registro no encontrado.") => new HttpError(404, msg);
export const badRequest = (msg: string) => new HttpError(400, msg);
export const conflict = (msg: string) => new HttpError(409, msg);
