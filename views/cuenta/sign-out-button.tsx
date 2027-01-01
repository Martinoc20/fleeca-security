"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/views/components/fleeca/ui";

export function SignOutButton() {
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="ghost"
      loading={loading}
      onClick={async () => {
        setLoading(true);
        await authClient.signOut();
        // Recarga completa para descartar la caché del router tras cerrar sesión.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/login";
      }}
    >
      <LogOut size={14} /> Cerrar sesión
    </Button>
  );
}
