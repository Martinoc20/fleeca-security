import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { platformSettings } from "@/lib/db/schema";
import { Panel, Skeleton } from "@/components/fleeca/ui";
import { ApplicationForm } from "./application-form";

export const metadata: Metadata = { title: "Postulación" };

export default function ApplicationPage() {
  return (
    <Panel className="w-full max-w-2xl p-7 md:p-8">
      <h1 className="text-xl font-bold tracking-tight">Formulario de postulación</h1>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Únete a Fleeca Security. El departamento de RRHH revisará tu candidatura y te contactará por Discord.</p>
      <Suspense fallback={<Skeleton className="mt-6 h-96" />}>
        <Content />
      </Suspense>
    </Panel>
  );
}

async function Content() {
  // La configuración se lee en cada petición (puede cambiar desde el panel).
  await connection();
  const [s] = await db.select().from(platformSettings).limit(1);
  if (s && !s.applicationsOpen) {
    return <p className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">Las postulaciones están cerradas en este momento. Vuelve a consultar más adelante.</p>;
  }
  return (
    <>
      {s?.applicationIntro && <p className="mt-4 whitespace-pre-line rounded-xl bg-[#f8faf8] p-4 text-xs leading-6 dark:bg-[#202e24]">{s.applicationIntro}</p>}
      <ApplicationForm />
    </>
  );
}
