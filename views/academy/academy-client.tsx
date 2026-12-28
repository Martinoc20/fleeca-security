"use client";

import { useState } from "react";
import {
  Award,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge, Button, EmptyState, PageHeader, Panel } from "@/views/components/fleeca/ui";

const courses = [
  {
    code: "FKA-001",
    title: "Certificación Taser",
    category: "Seguridad",
    level: "Certificación",
    description: "Formación supervisada centrada en responsabilidades, prevención, protocolos institucionales y evaluación de conocimientos.",
    icon: ShieldCheck,
  },
  {
    code: "FKA-002",
    title: "Certificación de porra",
    category: "Seguridad",
    level: "Certificación",
    description: "Formación supervisada sobre normativa interna, prevención de riesgos, proporcionalidad y responsabilidades del personal.",
    icon: ShieldCheck,
  },
  {
    code: "FKA-003",
    title: "Formación en Recursos Humanos",
    category: "RRHH",
    level: "Formación interna",
    description: "Procesos de selección, entrevistas, incorporación, acompañamiento y gestión documental del personal.",
    icon: Users,
  },
  {
    code: "FKA-004",
    title: "Formación administrativa",
    category: "Administración",
    level: "Desarrollo profesional",
    description: "Organización de equipos, seguimiento de actividades, comunicación institucional y toma responsable de decisiones.",
    icon: BriefcaseBusiness,
  },
];

type Tab = "catalogo" | "mis-cursos" | "certificaciones";

export function AcademyClient({ canManage }: { canManage: boolean }) {
  const [tab, setTab] = useState<Tab>("catalogo");

  return (
    <div className="space-y-7">
      <PageHeader
        title="Fleeca Academy"
        description="Centro interno de formación, capacitación y desarrollo profesional."
        action={canManage ? <Badge tone="violet">Panel de instructores y administración</Badge> : undefined}
      />

      <Panel className="overflow-hidden border-0 bg-[#10291c] p-6 text-white dark:bg-[#10291c] md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl">
            <Badge tone="green">Academia institucional</Badge>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight md:text-4xl">Aprender. Certificarse. Crecer.</h2>
            <p className="mt-3 text-sm leading-6 text-emerald-100/75">
              Un espacio para organizar la formación del personal de Fleeca, consultar cursos y mantener un historial verificable de certificaciones.
            </p>
          </div>
          <div className="grid h-20 w-20 place-items-center rounded-3xl border border-white/10 bg-white/5">
            <GraduationCap size={42} className="text-emerald-200" />
          </div>
        </div>
        <div className="mt-7 grid gap-3 sm:grid-cols-3">
          {[
            { icon: BookOpen, label: "Catálogo", value: "Cursos internos" },
            { icon: CalendarDays, label: "Sesiones", value: "Horarios y cupos" },
            { icon: Award, label: "Certificaciones", value: "Historial individual" },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <item.icon size={18} className="text-emerald-200" />
              <p className="mt-3 text-xs font-semibold text-emerald-100/60">{item.label}</p>
              <p className="mt-1 text-sm font-bold">{item.value}</p>
            </div>
          ))}
        </div>
      </Panel>

      <div className="flex flex-wrap gap-2">
        {([
          ["catalogo", "Catálogo de cursos"],
          ["mis-cursos", "Mis formaciones"],
          ["certificaciones", "Mis certificaciones"],
        ] as [Tab, string][]).map(([value, label]) => (
          <Button key={value} size="sm" variant={tab === value ? "primary" : "outline"} onClick={() => setTab(value)}>
            {label}
          </Button>
        ))}
      </div>

      {tab === "catalogo" ? (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold">Cursos disponibles en el catálogo inicial</h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">La programación de sesiones, instructores e inscripciones se habilitará en la siguiente fase.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {courses.map((course) => (
              <Panel key={course.code} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#eaf5ee] text-[#087c45] dark:bg-[#1d3928] dark:text-[#79d99e]">
                    <course.icon size={21} />
                  </div>
                  <Badge tone="gray">{course.category}</Badge>
                </div>
                <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400">{course.code} · {course.level}</p>
                <h3 className="mt-1 text-base font-bold">{course.title}</h3>
                <p className="mt-2 min-h-12 text-xs leading-5 text-gray-500 dark:text-gray-400">{course.description}</p>
                <div className="mt-4 flex items-center gap-2 border-t border-[#edf0ee] pt-4 text-xs text-gray-400 dark:border-[#2b3b30]">
                  <CalendarDays size={14} />
                  Próximamente: sesiones e inscripciones
                </div>
              </Panel>
            ))}
          </div>
        </section>
      ) : tab === "mis-cursos" ? (
        <Panel className="p-6">
          <EmptyState icon={ClipboardCheck} title="Todavía no tienes formaciones" description="Cuando se habiliten las inscripciones y seas admitido en una sesión, tus cursos aparecerán aquí." />
        </Panel>
      ) : (
        <Panel className="p-6">
          <EmptyState icon={Award} title="Aún no hay certificaciones" description="Las certificaciones obtenidas se vincularán automáticamente a tu expediente y quedarán disponibles en esta sección." />
        </Panel>
      )}

      <Panel className="p-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 size={18} className="mt-0.5 text-[#15945a]" />
          <div>
            <h3 className="text-sm font-bold">Formación con supervisión y trazabilidad</h3>
            <p className="mt-1 text-xs leading-5 text-gray-500 dark:text-gray-400">
              Las certificaciones requerirán instructores autorizados, asistencia registrada y una evaluación. Completar un curso podrá habilitar requisitos formativos, pero nunca generará un ascenso automático.
            </p>
          </div>
        </div>
      </Panel>
    </div>
  );
}
