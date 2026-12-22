"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { api } from "@/views/components/fleeca/feedback";
import { Button, Input, TextArea } from "@/views/components/fleeca/ui";

const empty = { fullName: "", discordUsername: "", phone: "", age: "", experience: "", availability: "", motivation: "", website: "" };

export function ApplicationForm() {
  const [f, setF] = useState(empty);
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api("/api/postulacion", {
        body: { ...f, discordUsername: f.discordUsername.trim().toLowerCase(), age: f.age ? Number(f.age) : null, accept },
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar la postulación.");
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="mt-8 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40">
          <CheckCircle2 size={26} />
        </div>
        <p className="mt-4 font-bold">Postulación enviada</p>
        <p className="mt-1 text-sm text-gray-500">RRHH revisará tu candidatura y se pondrá en contacto contigo por Discord.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 grid gap-4 md:grid-cols-2">
      <Input label="Nombre y apellido (IC)" required maxLength={80} value={f.fullName} onChange={set("fullName")} />
      <Input label="Usuario de Discord" required value={f.discordUsername} onChange={set("discordUsername")} placeholder="tu.usuario" autoCapitalize="none" />
      <Input label="Teléfono IC" maxLength={30} value={f.phone} onChange={set("phone")} />
      <Input label="Edad (IC)" type="number" min={16} max={99} value={f.age} onChange={set("age")} />
      <TextArea className="md:col-span-2" label="Experiencia previa" maxLength={2000} value={f.experience} onChange={set("experience")} rows={3} />
      <Input className="md:col-span-2" label="Disponibilidad horaria" maxLength={500} value={f.availability} onChange={set("availability")} placeholder="Ej. tardes entre semana y fines de semana" />
      <TextArea className="md:col-span-2" label="¿Por qué quieres unirte a Fleeca Security?" required maxLength={3000} value={f.motivation} onChange={set("motivation")} rows={4} />
      {/* Campo trampa anti-spam, oculto para personas */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} className="hidden" aria-hidden="true" />
      <label className="flex items-start gap-2 text-xs text-gray-600 md:col-span-2 dark:text-gray-300">
        <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} required className="mt-0.5 accent-[#087c45]" />
        Acepto que RRHH de Fleeca Security conserve estos datos para evaluar mi candidatura.
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 md:col-span-2 dark:bg-rose-950/30 dark:text-rose-300">
          {error}
        </p>
      )}
      <div className="md:col-span-2">
        <Button type="submit" loading={loading} className="w-full">
          <Send size={14} /> Enviar postulación
        </Button>
      </div>
    </form>
  );
}
