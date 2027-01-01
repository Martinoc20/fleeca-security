import "server-only";
import { z } from "zod";
import { CANDIDATE_STATUS } from "@/lib/constants";
import { zDiscord, zEnum, zOptText, zText } from "@/controllers/base/http";

export const candidateBaseSchema = z.object({
  fullName: zText(80),
  discordUsername: zDiscord,
  phone: zOptText(30),
  age: z.coerce.number().int().min(16, "Edad mínima 16.").max(99).optional().nullable(),
  experience: zOptText(2000),
  availability: zOptText(500),
  motivation: zText(3000),
});

export const candidateUpdateSchema = candidateBaseSchema.partial().extend({
  status: zEnum(CANDIDATE_STATUS).optional(),
  interviewDate: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Fecha inválida.")
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
  interviewerName: zOptText(80),
  interviewAnswers: z
    .array(z.object({ question: z.string().trim().max(500), answer: z.string().trim().max(3000) }))
    .max(60)
    .optional(),
  interviewNotes: zOptText(4000),
  score: z.coerce.number().int().min(0).max(10).optional().nullable(),
});

/** Batería sugerida; solo se carga si RRHH lo pide explícitamente desde la interfaz. */
export const SUGGESTED_QUESTIONS: { category: string; question: string }[] = [
  { category: "Presentación", question: "Preséntate: nombre de tu personaje, edad y trayectoria en la ciudad." },
  { category: "Presentación", question: "¿Por qué quieres formar parte de Fleeca Security?" },
  { category: "Experiencia", question: "¿Has trabajado antes en seguridad privada, cuerpos de seguridad u otras empresas? Describe tu experiencia." },
  { category: "Experiencia", question: "¿Qué cualidades aportarías al equipo?" },
  { category: "Disponibilidad", question: "¿Qué disponibilidad horaria tienes durante la semana?" },
  { category: "Normativa", question: "¿Qué harías si un superior te da una orden que contradice el protocolo interno?" },
  { category: "Normativa", question: "Explica la diferencia entre la actuación de un agente de seguridad privada y la de la policía." },
  { category: "Situaciones", question: "Durante un traslado de valores se produce un intento de robo. ¿Cómo actúas?" },
  { category: "Situaciones", question: "Un cliente se vuelve agresivo en un evento que estás custodiando. ¿Cómo lo gestionas?" },
  { category: "Situaciones", question: "Detectas que un compañero incumple el reglamento. ¿Qué haces?" },
  { category: "Compromiso", question: "¿Conoces y aceptas el reglamento interno y la cadena de mando de la empresa?" },
];
