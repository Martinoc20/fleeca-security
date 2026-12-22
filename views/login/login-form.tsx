"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { LogIn } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button, Input } from "@/views/components/fleeca/ui";

const ERRORS: Record<string, string> = {
  INVALID_USERNAME_OR_PASSWORD: "Usuario o contraseña incorrectos.",
  INVALID_USERNAME: "El usuario no es válido.",
  USERNAME_TOO_SHORT: "El usuario es demasiado corto.",
  USERNAME_TOO_LONG: "El usuario es demasiado largo.",
};

export function LoginForm() {
  const params = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const registered = params.get("registrada") === "1";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await authClient.signIn.username({ username: username.trim().toLowerCase(), password });
    if (error) {
      setLoading(false);
      if (error.status === 429) return setError("Demasiados intentos. Espera un minuto e inténtalo de nuevo.");
      return setError((error.code && ERRORS[error.code]) || "Usuario o contraseña incorrectos.");
    }
    const next = params.get("next");
    window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      {registered && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
          Cuenta creada. Queda <b>pendiente de aprobación</b> por la administración; podrás consultar su estado al iniciar sesión.
        </p>
      )}
      <Input
        label="Usuario (nombre de Discord)"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="tu.usuario"
      />
      <Input label="Contraseña" name="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">
          {error}
        </p>
      )}
      <Button type="submit" loading={loading} className="w-full">
        <LogIn size={15} /> Iniciar sesión
      </Button>
      <p className="text-center text-xs text-gray-500">
        ¿No tienes cuenta?{" "}
        <Link href="/registro" className="font-semibold text-[#087c45] hover:underline dark:text-[#79d99e]">
          Solicitar acceso
        </Link>
      </p>
    </form>
  );
}
