import { NextResponse } from "next/server";
import { LAB_RANK_COOKIE } from "@/lib/lab-viewer";

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 }); }
  const rankPosition = (body as { rankPosition?: unknown } | null)?.rankPosition;
  if (typeof rankPosition !== "number" || !Number.isInteger(rankPosition) || rankPosition < 1 || rankPosition > 11) {
    return NextResponse.json({ error: "Rango de prueba inválido." }, { status: 400 });
  }
  const response = NextResponse.json({ ok: true, rankPosition });
  response.cookies.set(LAB_RANK_COOKIE, String(rankPosition), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return response;
}
