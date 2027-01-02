import { NextResponse, type NextRequest } from "next/server";

// Fleeca Lab es un entorno de pruebas: no exige autenticación de empleados
// ni una clave compartida para abrir el panel.
export function proxy(_request: NextRequest) {
  return NextResponse.next();
}

export const config = { matcher: ["/:path*"] };
