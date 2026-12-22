import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Info } from "lucide-react";
import { db } from "@/lib/db";
import { platformSettings } from "@/lib/db/schema";
import { Panel, Skeleton } from "@/components/fleeca/ui";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default function LoginPage() {
  return (
    <Panel className="w-full max-w-md p-7 md:p-8">
      <h1 className="text-xl font-bold tracking-tight">Acceso institucional</h1>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Inicia sesión con tu usuario y contraseña.</p>
      <Suspense fallback={null}>
        <LoginNotice />
      </Suspense>
      <Suspense fallback={<Skeleton className="mt-6 h-56" />}>
        <LoginForm />
      </Suspense>
    </Panel>
  );
}

async function LoginNotice() {
  await connection();
  let notice: string | null = null;
  try {
    const [s] = await db.select({ loginNotice: platformSettings.loginNotice }).from(platformSettings).limit(1);
    notice = s?.loginNotice ?? null;
  } catch {
    notice = null;
  }
  if (!notice) return null;
  return (
    <div className="mt-4 flex gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
      <Info size={15} className="mt-0.5 shrink-0" />
      <p className="whitespace-pre-line">{notice}</p>
    </div>
  );
}
