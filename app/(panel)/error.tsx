"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button, Panel } from "@/views/components/fleeca/ui";

export default function PanelError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <Panel className="mx-auto max-w-lg p-8 text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/40">
        <AlertTriangle size={22} />
      </div>
      <p className="mt-4 text-base font-bold">No se pudo cargar esta sección</p>
      <p className="mt-2 text-sm text-gray-500">Puede deberse a un problema de conexión con la base de datos. Inténtalo de nuevo.</p>
      {error.digest && <p className="mt-2 text-[10px] text-gray-400">Referencia: {error.digest}</p>}
      <Button className="mt-5" onClick={reset}>
        Reintentar
      </Button>
    </Panel>
  );
}
