"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { api } from "@/views/components/fleeca/feedback";
import { Button, Input } from "@/views/components/fleeca/ui";

export function RegisterForm() {
  const [form, setForm] = useState({ username: "", name: "", password: "", confirm: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const username = form.username.trim().toLowerCase();
    if (!/^[a-z0-9_.]{2,32}$/.test(username)) return setError("El usuario debe tener 2-32 caracteres: letras minúsculas, números, punto o guion bajo (como en Discord).");
    if (form.password.length < 8) return setError("La contraseña debe tener al menos 8 caracteres.");
    if (form.password !== form.confirm) return setError("Las contraseñas no coinciden.");
    setLoading(true);
    try {
      const res = await api<{ status: string }>("/api/registro", { body: { username, name: form.name.trim(), password: form.password } });
      window.location.href = res.status === "aprobada" ? "/login" : "/login?registrada=1";
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la cuenta.");
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <Input label="Usuario (nombre de Discord)" required autoComplete="username" autoCapitalize="none" spellCheck={false} value={form.username} onChange={set("username")} placeholder="tu.usuario" hint="Sin @" />
      <Input label="Nombre y apellido (IC)" required maxLength={80} value={form.name} onChange={set("name")} placeholder="Nombre de tu personaje" />
      <Input label="Contraseña" type="password" required autoComplete="new-password" minLength={8} value={form.password} onChange={set("password")} hint="Mínimo 8 caracteres" />
      <Input label="Repetir contraseña" type="password" required autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />
      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">
          {error}
        </p>
      )}
      <Button type="submit" loading={loading} className="w-full">
        <UserPlus size={15} /> Crear cuenta
      </Button>
      <p className="text-center text-xs text-gray-500">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="font-semibold text-[#087c45] hover:underline dark:text-[#79d99e]">
          Iniciar sesión
        </Link>
      </p>
    </form>
  );
}
