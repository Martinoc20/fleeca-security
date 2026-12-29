import { relations, sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  AccountStatus,
  CandidateStatus,
  DisciplineStatus,
  DisciplineType,
  EmployeeStatus,
  NoticeStatus,
  OperationStatus,
  ProposalCategory,
  ProposalStatus,
  InstructorType,
  RequestStatus,
  RequestType,
  TransactionType,
  VehicleStatus,
} from "@/lib/constants";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

// =====================================================================
// Better Auth (user, session, account, verification, rate_limit)
// =====================================================================
export const user = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    // Better Auth exige un email: se genera uno interno a partir del usuario y nunca se usa para iniciar sesión.
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    username: text("username").unique(),
    displayUsername: text("display_username"),
    accountStatus: text("account_status").$type<AccountStatus>().notNull().default("pendiente"),
    isSuperAdmin: boolean("is_super_admin").notNull().default(false),
    reviewedById: text("reviewed_by_id"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNote: text("review_note"),
    ...timestamps,
  },
  (t) => [index("user_account_status_idx").on(t.accountStatus)],
);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [index("session_userId_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    ...timestamps,
  },
  (t) => [index("account_userId_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

// =====================================================================
// Jerarquía y permisos
// =====================================================================
export const ranks = pgTable("ranks", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  /** 1 = Cúpula (máxima autoridad) ... 11 = En Prácticas */
  position: integer("position").notNull().unique(),
  ...timestamps,
});

export const rankPermissions = pgTable(
  "rank_permissions",
  {
    rankId: integer("rank_id")
      .notNull()
      .references(() => ranks.id, { onDelete: "cascade" }),
    permission: text("permission").notNull(),
  },
  (t) => [primaryKey({ columns: [t.rankId, t.permission] })],
);

// =====================================================================
// Archivos (adjuntos e imágenes). Se guardan en PostgreSQL para no depender
// de almacenamiento externo; se sirven solo por API autenticada.
// =====================================================================
export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    data: bytea("data").notNull(),
    purpose: text("purpose").$type<"foto" | "adjunto">().notNull(),
    uploadedById: text("uploaded_by_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("files_uploaded_by_idx").on(t.uploadedById)],
);

// =====================================================================
// Empleados
// =====================================================================
export const employees = pgTable(
  "employees",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fullName: text("full_name").notNull(),
    /** Usuario de Discord normalizado en minúsculas. Clave natural para evitar duplicados. */
    discordUsername: text("discord_username").notNull(),
    badgeNumber: text("badge_number"),
    phone: text("phone"),
    rankId: integer("rank_id")
      .notNull()
      .references(() => ranks.id, { onDelete: "restrict" }),
    status: text("status").$type<EmployeeStatus>().notNull().default("activo"),
    /** Si el estado lo fijó una solicitud aprobada, guarda su id para revertirlo al finalizar. */
    statusRequestId: uuid("status_request_id"),
    joinedAt: date("joined_at").notNull(),
    notes: text("notes"),
    instructorTypes: text("instructor_types").$type<InstructorType[]>().notNull().default(sql`'{}'::text[]`),
    photoFileId: uuid("photo_file_id").references(() => files.id, { onDelete: "set null" }),
    userId: text("user_id")
      .unique()
      .references(() => user.id, { onDelete: "set null" }),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("employees_discord_username_uq").on(t.discordUsername),
    uniqueIndex("employees_badge_number_uq").on(t.badgeNumber).where(sql`${t.badgeNumber} is not null`),
    index("employees_rank_idx").on(t.rankId),
    index("employees_status_idx").on(t.status),
  ],
);

// =====================================================================
// Operaciones
// =====================================================================
export const operations = pgTable(
  "operations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    type: text("type").notNull(),
    description: text("description"),
    location: text("location"),
    status: text("status").$type<OperationStatus>().notNull().default("programada"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    responsibleId: uuid("responsible_id").references(() => employees.id, { onDelete: "set null" }),
    vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("operations_status_idx").on(t.status), index("operations_scheduled_idx").on(t.scheduledAt)],
);

export const operationParticipants = pgTable(
  "operation_participants",
  {
    operationId: uuid("operation_id")
      .notNull()
      .references(() => operations.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.operationId, t.employeeId] })],
);

// =====================================================================
// Vehículos
// =====================================================================
export const vehicles = pgTable(
  "vehicles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    model: text("model").notNull(),
    plate: text("plate").notNull(),
    type: text("type").notNull(),
    status: text("status").$type<VehicleStatus>().notNull().default("disponible"),
    assignedEmployeeId: uuid("assigned_employee_id").references(() => employees.id, { onDelete: "set null" }),
    notes: text("notes"),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [uniqueIndex("vehicles_plate_uq").on(t.plate)],
);

// =====================================================================
// Actividades y encargos independientes de Operaciones
// =====================================================================

export const activities = pgTable("activities", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: text("type").notNull(),
  description: text("description"),
  vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
  imageFileId: uuid("image_file_id").references(() => files.id, { onDelete: "set null" }),
  performedAt: timestamp("performed_at", { withTimezone: true }).notNull().defaultNow(),
  createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
  ...timestamps,
}, (t) => [index("activities_performed_idx").on(t.performedAt)]);
export const activityParticipants = pgTable("activity_participants", {
  activityId: uuid("activity_id").notNull().references(() => activities.id, { onDelete: "cascade" }),
  employeeId: uuid("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.activityId, t.employeeId] })]);
export const jobOrders = pgTable("job_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
  imageFileId: uuid("image_file_id").references(() => files.id, { onDelete: "set null" }),
  status: text("status").notNull().default("pendiente"),
  createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
  ...timestamps,
}, (t) => [index("job_orders_created_idx").on(t.createdAt)]);
export const jobOrderParticipants = pgTable("job_order_participants", {
  jobOrderId: uuid("job_order_id").notNull().references(() => jobOrders.id, { onDelete: "cascade" }),
  employeeId: uuid("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.jobOrderId, t.employeeId] })]);

// =====================================================================
// Finanzas
// =====================================================================
export const financeTransactions = pgTable(
  "finance_transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: text("type").$type<TransactionType>().notNull(),
    concept: text("concept").notNull(),
    category: text("category").notNull(),
    /** Importe en dólares (enteros, como en el servidor). */
    amount: bigint("amount", { mode: "number" }).notNull(),
    date: date("date").notNull(),
    notes: text("notes"),
    employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("finance_date_idx").on(t.date)],
);

// =====================================================================
// Disciplina
// =====================================================================
export const disciplineRecords = pgTable(
  "discipline_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
    /** Copia del nombre para conservar el antecedente aunque se elimine la ficha. */
    employeeName: text("employee_name").notNull(),
    type: text("type").$type<DisciplineType>().notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    measure: text("measure"),
    observations: text("observations"),
    status: text("status").$type<DisciplineStatus>().notNull().default("abierta"),
    incidentDate: date("incident_date").notNull(),
    responsibleUserId: text("responsible_user_id").references(() => user.id, { onDelete: "set null" }),
    responsibleName: text("responsible_name").notNull(),
    ...timestamps,
  },
  (t) => [index("discipline_employee_idx").on(t.employeeId)],
);

// =====================================================================
// Comunicados
// =====================================================================
export const notices = pgTable(
  "notices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    status: text("status").$type<NoticeStatus>().notNull().default("borrador"),
    pinned: boolean("pinned").notNull().default(false),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("notices_status_idx").on(t.status, t.publishedAt)],
);

// =====================================================================
// Solicitudes de empleados (ausencia / baja de actividad)
// =====================================================================
export const employeeRequests = pgTable(
  "employee_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    type: text("type").$type<RequestType>().notNull(),
    reason: text("reason").notNull(),
    description: text("description").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    status: text("status").$type<RequestStatus>().notNull().default("pendiente"),
    reviewNote: text("review_note"),
    reviewedById: text("reviewed_by_id").references(() => user.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("requests_employee_idx").on(t.employeeId), index("requests_status_idx").on(t.status)],
);

export const employeeRequestFiles = pgTable(
  "employee_request_files",
  {
    requestId: uuid("request_id")
      .notNull()
      .references(() => employeeRequests.id, { onDelete: "cascade" }),
    fileId: uuid("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.requestId, t.fileId] })],
);

export const employeeRequestEvents = pgTable(
  "employee_request_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => employeeRequests.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    note: text("note"),
    actorUserId: text("actor_user_id").references(() => user.id, { onDelete: "set null" }),
    actorName: text("actor_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("request_events_request_idx").on(t.requestId)],
);

// =====================================================================
// RRHH
// =====================================================================
export const candidates = pgTable(
  "candidates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fullName: text("full_name").notNull(),
    discordUsername: text("discord_username").notNull(),
    phone: text("phone"),
    age: integer("age"),
    experience: text("experience"),
    availability: text("availability"),
    motivation: text("motivation").notNull(),
    status: text("status").$type<CandidateStatus>().notNull().default("nuevo"),
    source: text("source").$type<"formulario" | "interno">().notNull().default("interno"),
    interviewDate: timestamp("interview_date", { withTimezone: true }),
    interviewerName: text("interviewer_name"),
    interviewAnswers: jsonb("interview_answers").$type<{ question: string; answer: string }[]>(),
    interviewNotes: text("interview_notes"),
    score: integer("score"),
    employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
    ipHash: text("ip_hash"),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("candidates_status_idx").on(t.status)],
);

export const interviewQuestions = pgTable("interview_questions", {
  id: serial("id").primaryKey(),
  question: text("question").notNull(),
  category: text("category").notNull().default("General"),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  ...timestamps,
});

// =====================================================================
// Notificaciones internas
// =====================================================================
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    link: text("link"),
    category: text("category").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.readAt, t.createdAt)],
);

// =====================================================================
// Auditoría (solo inserción; no existen rutas para modificar o borrar)
// =====================================================================
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorUserId: text("actor_user_id").references(() => user.id, { onDelete: "set null" }),
    actorName: text("actor_name").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    summary: text("summary").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt), index("audit_entity_idx").on(t.entityType, t.entityId)],
);

// =====================================================================
// Configuración (filas únicas id = 1)
// =====================================================================
export const platformSettings = pgTable("platform_settings", {
  id: integer("id").primaryKey().default(1),
  registrationOpen: boolean("registration_open").notNull().default(true),
  applicationsOpen: boolean("applications_open").notNull().default(true),
  loginNotice: text("login_notice"),
  applicationIntro: text("application_intro"),
  updatedById: text("updated_by_id").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const botSettings = pgTable("bot_settings", {
  id: integer("id").primaryKey().default(1),
  enabled: boolean("enabled").notNull().default(false),
  guildId: text("guild_id"),
  channelId: text("channel_id"),
  notifyNotices: boolean("notify_notices").notNull().default(true),
  notifyRequests: boolean("notify_requests").notNull().default(true),
  notifyAccounts: boolean("notify_accounts").notNull().default(true),
  notifyPersonnel: boolean("notify_personnel").notNull().default(true),
  notifyOperations: boolean("notify_operations").notNull().default(false),
  lastCheckAt: timestamp("last_check_at", { withTimezone: true }),
  lastCheckOk: boolean("last_check_ok"),
  lastCheckMessage: text("last_check_message"),
  lastDeliveryAt: timestamp("last_delivery_at", { withTimezone: true }),
  lastDeliveryError: text("last_delivery_error"),
  updatedById: text("updated_by_id").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// =====================================================================
// Propuestas del personal para el Roadmap
// =====================================================================
export const roadmapProposals = pgTable(
  "roadmap_proposals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    employeeId: uuid("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    category: text("category").$type<ProposalCategory>().notNull(),
    description: text("description").notNull(),
    status: text("status").$type<ProposalStatus>().notNull().default("pendiente"),
    reviewNote: text("review_note"),
    reviewedById: text("reviewed_by_id").references(() => user.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("roadmap_proposals_employee_idx").on(t.employeeId, t.createdAt),
    index("roadmap_proposals_status_idx").on(t.status, t.createdAt),
  ],
);



// =====================================================================
// Versiones administrables del Roadmap
// =====================================================================
export const roadmapVersions = pgTable(
  "roadmap_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    version: text("version").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    status: text("status").notNull().default("Planificada"),
    current: boolean("current").notNull().default(false),
    featured: boolean("featured").notNull().default(false),
    icon: text("icon").notNull().default("Workflow"),
    items: jsonb("items").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    sortOrder: integer("sort_order").notNull().default(0),
    updatedById: text("updated_by_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("roadmap_versions_sort_idx").on(t.sortOrder)],
);

// =====================================================================
// Relaciones
// =====================================================================
export const userRelations = relations(user, ({ one, many }) => ({
  employee: one(employees, { fields: [user.id], references: [employees.userId] }),
  sessions: many(session),
  accounts: many(account),
}));

export const rankRelations = relations(ranks, ({ many }) => ({
  permissions: many(rankPermissions),
  employees: many(employees),
}));

export const rankPermissionRelations = relations(rankPermissions, ({ one }) => ({
  rank: one(ranks, { fields: [rankPermissions.rankId], references: [ranks.id] }),
}));

export const employeeRelations = relations(employees, ({ one, many }) => ({
  rank: one(ranks, { fields: [employees.rankId], references: [ranks.id] }),
  user: one(user, { fields: [employees.userId], references: [user.id] }),
  photo: one(files, { fields: [employees.photoFileId], references: [files.id] }),
  requests: many(employeeRequests),
  disciplineRecords: many(disciplineRecords),
}));

export const operationRelations = relations(operations, ({ one, many }) => ({
  responsible: one(employees, { fields: [operations.responsibleId], references: [employees.id] }),
  vehicle: one(vehicles, { fields: [operations.vehicleId], references: [vehicles.id] }),
  participants: many(operationParticipants),
}));

export const operationParticipantRelations = relations(operationParticipants, ({ one }) => ({
  operation: one(operations, { fields: [operationParticipants.operationId], references: [operations.id] }),
  employee: one(employees, { fields: [operationParticipants.employeeId], references: [employees.id] }),
}));

export const vehicleRelations = relations(vehicles, ({ one, many }) => ({
  assignedEmployee: one(employees, { fields: [vehicles.assignedEmployeeId], references: [employees.id] }),
  activities: many(activities), jobOrders: many(jobOrders),
}));
export const activityRelations = relations(activities, ({ one, many }) => ({
  vehicle: one(vehicles, { fields: [activities.vehicleId], references: [vehicles.id] }),
  image: one(files, { fields: [activities.imageFileId], references: [files.id] }),
  participants: many(activityParticipants),
}));
export const activityParticipantRelations = relations(activityParticipants, ({ one }) => ({
  activity: one(activities, { fields: [activityParticipants.activityId], references: [activities.id] }),
  employee: one(employees, { fields: [activityParticipants.employeeId], references: [employees.id] }),
}));
export const jobOrderRelations = relations(jobOrders, ({ one, many }) => ({
  vehicle: one(vehicles, { fields: [jobOrders.vehicleId], references: [vehicles.id] }),
  image: one(files, { fields: [jobOrders.imageFileId], references: [files.id] }),
  participants: many(jobOrderParticipants),
}));
export const jobOrderParticipantRelations = relations(jobOrderParticipants, ({ one }) => ({
  jobOrder: one(jobOrders, { fields: [jobOrderParticipants.jobOrderId], references: [jobOrders.id] }),
  employee: one(employees, { fields: [jobOrderParticipants.employeeId], references: [employees.id] }),
}));

export const financeRelations = relations(financeTransactions, ({ one }) => ({
  employee: one(employees, { fields: [financeTransactions.employeeId], references: [employees.id] }),
}));

export const disciplineRelations = relations(disciplineRecords, ({ one }) => ({
  employee: one(employees, { fields: [disciplineRecords.employeeId], references: [employees.id] }),
}));

export const employeeRequestRelations = relations(employeeRequests, ({ one, many }) => ({
  employee: one(employees, { fields: [employeeRequests.employeeId], references: [employees.id] }),
  files: many(employeeRequestFiles),
  events: many(employeeRequestEvents),
}));

export const employeeRequestFileRelations = relations(employeeRequestFiles, ({ one }) => ({
  request: one(employeeRequests, { fields: [employeeRequestFiles.requestId], references: [employeeRequests.id] }),
  file: one(files, { fields: [employeeRequestFiles.fileId], references: [files.id] }),
}));

export const employeeRequestEventRelations = relations(employeeRequestEvents, ({ one }) => ({
  request: one(employeeRequests, { fields: [employeeRequestEvents.requestId], references: [employeeRequests.id] }),
}));

export const candidateRelations = relations(candidates, ({ one }) => ({
  employee: one(employees, { fields: [candidates.employeeId], references: [employees.id] }),
}));
