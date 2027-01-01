import "server-only";
import { z } from "zod";
import {
  DISCIPLINE_STATUS,
  DISCIPLINE_TYPES,
  NOTICE_STATUS,
  OPERATION_STATUS,
  TRANSACTION_TYPES,
  VEHICLE_STATUS,
} from "@/lib/constants";
import { zDate, zEnum, zOptText, zOptUuid, zText, zUuid } from "@/controllers/base/http";

export const operationSchema = z.object({
  title: zText(120),
  type: zText(60),
  description: zOptText(4000),
  location: zOptText(200),
  status: zEnum(OPERATION_STATUS).default("programada"),
  scheduledAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Fecha y hora inválidas."),
  responsibleId: zOptUuid,
  vehicleId: zOptUuid,
  participantIds: z.array(z.string().uuid()).max(50).default([]),
});

export const vehicleSchema = z.object({
  model: zText(80),
  plate: zText(16).transform((v) => v.toUpperCase()),
  type: zText(40),
  status: zEnum(VEHICLE_STATUS).default("disponible"),
  assignedEmployeeId: zOptUuid,
  notes: zOptText(2000),
});

export const transactionSchema = z.object({
  type: zEnum(TRANSACTION_TYPES),
  concept: zText(120),
  category: zText(40),
  amount: z.coerce.number().int("El importe debe ser un número entero.").positive("El importe debe ser mayor que cero.").max(1_000_000_000_000),
  date: zDate,
  notes: zOptText(2000),
  employeeId: zOptUuid,
});

export const disciplineSchema = z.object({
  employeeId: zUuid,
  type: zEnum(DISCIPLINE_TYPES),
  title: zText(120),
  description: zText(4000),
  measure: zOptText(500),
  observations: zOptText(4000),
  status: zEnum(DISCIPLINE_STATUS).default("abierta"),
  incidentDate: zDate,
});

export const noticeSchema = z.object({
  title: zText(150),
  content: zText(10000),
  status: zEnum(NOTICE_STATUS).default("borrador"),
  pinned: z.boolean().default(false),
});
