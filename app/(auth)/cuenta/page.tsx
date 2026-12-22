import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { Clock3, ShieldX, Ban, CheckCircle2 } from "lucide-react";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { getViewer } from "@/lib/server/viewer";
import { Panel, Skeleton } from "@/components/fleeca/ui";
import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = { title: "Estado de la cuenta" };

export default function AccountStatusPage() {
  return (
    <Panel className="w-full max-w-md p-8 text-center">
      <Suspense fallback={<Skeleton className="h-48" />}>
        <Status />
      </Suspense>
    </Panel>
  );
}

async function Status() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const [row] = await db.select({ reviewNote: user.reviewNote }).from(user).where(eq(user.id, viewer.userId)).limit(1);

  const map = {
    pendiente: { icon: Clock3, color: "bg-blue-50 text-blue-600 dark:bg-blue-950/40", title: "Cuenta pendiente de aprobación", text: "Tu solicitud de acceso fue recibida. Un miembro autorizado de la administración la revisará en breve." },
    rechazada: { icon: ShieldX, color: "bg-rose-50 text-rose-600 dark:bg-rose-950/40", title: "Solicitud rechazada", text: "La administración rechazó tu solicitud de acceso." },
    suspendida: { icon: Ban, color: "bg-rose-50 text-rose-600 dark:bg-rose-950/40", title: "Cuenta suspendida", text: "Tu cuenta fue suspendida por la administración." },
    aprobada: { icon: CheckCircle2, color: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40", title: "Cuenta aprobada", text: "Tu cuenta está activa." },
  } as const;
  const s = map[viewer.accountStatus];
  const Icon = s.icon;
  return (
    <>
      <div className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl ${s.color}`}>
        <Icon size={26} />
      </div>
      <h1 className="mt-5 text-lg font-bold">{s.title}</h1>
      <p className="mt-2 text-sm leading-6 text-gray-500">{s.text}</p>
      <p className="mt-3 text-xs text-gray-400">Usuario: @{viewer.username}</p>
      {row?.reviewNote && viewer.accountStatus !== "aprobada" && (
        <p className="mt-4 rounded-xl bg-[#f8faf8] p-3 text-left text-xs leading-5 dark:bg-[#202e24]">
          <b>Observación:</b> {row.reviewNote}
        </p>
      )}
      <div className="mt-6 flex justify-center gap-2">
        {viewer.accountStatus === "aprobada" ? (
          <Link href="/" className="inline-flex h-10 items-center rounded-xl bg-[#087c45] px-4 text-xs font-semibold text-white hover:bg-[#066638]">
            Ir al panel
          </Link>
        ) : null}
        <SignOutButton />
      </div>
    </>
  );
}
