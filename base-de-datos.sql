-- =====================================================================
-- FLEECA SECURITY · Script completo de base de datos
-- Pegar entero en el editor SQL de Neon (SQL Editor) y ejecutar.
--
-- * Sirve para una base vacía y para la base anterior (con las tablas de
--   Better Auth y la tabla "employees" vieja).
-- * No borra datos. La tabla "employees" anterior queda como "employees_legacy".
-- * Se puede ejecutar más de una vez sin duplicar nada.
-- * Todo va en una transacción: si algo falla, no se cambia nada.
--
-- Generado a partir de drizzle/*.sql. No editar a mano: regenerar si cambian.
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- 0000_inicial
-- ---------------------------------------------------------------------
-- Compatible con una base que ya tiene las tablas de Better Auth y una tabla "employees" anterior.
-- No borra datos: crea solo lo que falta, agrega columnas nuevas y aparta la tabla "employees" anterior
-- como "employees_legacy" (sus datos se importan en 0002).
DO $$
DECLARE r record;
BEGIN
  IF to_regclass('public.employees') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'employees' AND column_name = 'rank_id'
  ) THEN
    ALTER TABLE public.employees RENAME TO employees_legacy;
    FOR r IN SELECT conname FROM pg_constraint
             WHERE conrelid = 'public.employees_legacy'::regclass AND conname LIKE 'employees%' LOOP
      EXECUTE format('ALTER TABLE public.employees_legacy RENAME CONSTRAINT %I TO %I', r.conname, 'legacy_' || r.conname);
    END LOOP;
    FOR r IN SELECT indexname FROM pg_indexes
             WHERE schemaname = 'public' AND tablename = 'employees_legacy' AND indexname LIKE 'employees%' LOOP
      EXECUTE format('ALTER INDEX public.%I RENAME TO %I', r.indexname, 'legacy_' || r.indexname);
    END LOOP;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "account" ADD COLUMN IF NOT EXISTS "account_id" text NOT NULL;

ALTER TABLE "account" ADD COLUMN IF NOT EXISTS "provider_id" text NOT NULL;

ALTER TABLE "account" ADD COLUMN IF NOT EXISTS "user_id" text NOT NULL;

ALTER TABLE "account" ADD COLUMN IF NOT EXISTS "access_token" text;

ALTER TABLE "account" ADD COLUMN IF NOT EXISTS "refresh_token" text;

ALTER TABLE "account" ADD COLUMN IF NOT EXISTS "id_token" text;

ALTER TABLE "account" ADD COLUMN IF NOT EXISTS "access_token_expires_at" timestamp with time zone;

ALTER TABLE "account" ADD COLUMN IF NOT EXISTS "refresh_token_expires_at" timestamp with time zone;

ALTER TABLE "account" ADD COLUMN IF NOT EXISTS "scope" text;

ALTER TABLE "account" ADD COLUMN IF NOT EXISTS "password" text;

ALTER TABLE "account" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

ALTER TABLE "account" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "audit_logs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"actor_user_id" text,
	"actor_name" text NOT NULL,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text,
	"summary" text NOT NULL,
	"metadata" jsonb,
	"ip_address" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "bot_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"guild_id" text,
	"channel_id" text,
	"notify_notices" boolean DEFAULT true NOT NULL,
	"notify_requests" boolean DEFAULT true NOT NULL,
	"notify_accounts" boolean DEFAULT true NOT NULL,
	"notify_personnel" boolean DEFAULT true NOT NULL,
	"notify_operations" boolean DEFAULT false NOT NULL,
	"last_check_at" timestamp with time zone,
	"last_check_ok" boolean,
	"last_check_message" text,
	"last_delivery_at" timestamp with time zone,
	"last_delivery_error" text,
	"updated_by_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" text NOT NULL,
	"discord_username" text NOT NULL,
	"phone" text,
	"age" integer,
	"experience" text,
	"availability" text,
	"motivation" text NOT NULL,
	"status" text DEFAULT 'nuevo' NOT NULL,
	"source" text DEFAULT 'interno' NOT NULL,
	"interview_date" timestamp with time zone,
	"interviewer_name" text,
	"interview_answers" jsonb,
	"interview_notes" text,
	"score" integer,
	"employee_id" uuid,
	"ip_hash" text,
	"created_by_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "discipline_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid,
	"employee_name" text NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"measure" text,
	"observations" text,
	"status" text DEFAULT 'abierta' NOT NULL,
	"incident_date" date NOT NULL,
	"responsible_user_id" text,
	"responsible_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "employee_request_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"request_id" uuid NOT NULL,
	"action" text NOT NULL,
	"note" text,
	"actor_user_id" text,
	"actor_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "employee_request_files" (
	"request_id" uuid NOT NULL,
	"file_id" uuid NOT NULL,
	CONSTRAINT "employee_request_files_request_id_file_id_pk" PRIMARY KEY("request_id","file_id")
);

CREATE TABLE IF NOT EXISTS "employee_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"type" text NOT NULL,
	"reason" text NOT NULL,
	"description" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date,
	"status" text DEFAULT 'pendiente' NOT NULL,
	"review_note" text,
	"reviewed_by_id" text,
	"reviewed_at" timestamp with time zone,
	"created_by_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "employees" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" text NOT NULL,
	"discord_username" text NOT NULL,
	"badge_number" text,
	"phone" text,
	"rank_id" integer NOT NULL,
	"status" text DEFAULT 'activo' NOT NULL,
	"status_request_id" uuid,
	"joined_at" date NOT NULL,
	"notes" text,
	"photo_file_id" uuid,
	"user_id" text,
	"created_by_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "employees_user_id_unique" UNIQUE("user_id")
);

CREATE TABLE IF NOT EXISTS "files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"data" "bytea" NOT NULL,
	"purpose" text NOT NULL,
	"uploaded_by_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "finance_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" text NOT NULL,
	"concept" text NOT NULL,
	"category" text NOT NULL,
	"amount" bigint NOT NULL,
	"date" date NOT NULL,
	"notes" text,
	"employee_id" uuid,
	"created_by_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "interview_questions" (
	"id" serial PRIMARY KEY NOT NULL,
	"question" text NOT NULL,
	"category" text DEFAULT 'General' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "notices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"status" text DEFAULT 'borrador' NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"author_id" text,
	"author_name" text NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"link" text,
	"category" text NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "operation_participants" (
	"operation_id" uuid NOT NULL,
	"employee_id" uuid NOT NULL,
	CONSTRAINT "operation_participants_operation_id_employee_id_pk" PRIMARY KEY("operation_id","employee_id")
);

CREATE TABLE IF NOT EXISTS "operations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"type" text NOT NULL,
	"description" text,
	"location" text,
	"status" text DEFAULT 'programada' NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"responsible_id" uuid,
	"vehicle_id" uuid,
	"created_by_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "platform_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"registration_open" boolean DEFAULT true NOT NULL,
	"applications_open" boolean DEFAULT true NOT NULL,
	"login_notice" text,
	"application_intro" text,
	"updated_by_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "rank_permissions" (
	"rank_id" integer NOT NULL,
	"permission" text NOT NULL,
	CONSTRAINT "rank_permissions_rank_id_permission_pk" PRIMARY KEY("rank_id","permission")
);

CREATE TABLE IF NOT EXISTS "ranks" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ranks_name_unique" UNIQUE("name"),
	CONSTRAINT "ranks_position_unique" UNIQUE("position")
);

CREATE TABLE IF NOT EXISTS "rate_limit" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL,
	CONSTRAINT "rate_limit_key_unique" UNIQUE("key")
);

CREATE TABLE IF NOT EXISTS "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);

ALTER TABLE "session" ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone NOT NULL;

ALTER TABLE "session" ADD COLUMN IF NOT EXISTS "token" text NOT NULL;

ALTER TABLE "session" ADD COLUMN IF NOT EXISTS "ip_address" text;

ALTER TABLE "session" ADD COLUMN IF NOT EXISTS "user_agent" text;

ALTER TABLE "session" ADD COLUMN IF NOT EXISTS "user_id" text NOT NULL;

ALTER TABLE "session" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

ALTER TABLE "session" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"username" text,
	"display_username" text,
	"account_status" text DEFAULT 'pendiente' NOT NULL,
	"is_super_admin" boolean DEFAULT false NOT NULL,
	"reviewed_by_id" text,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email"),
	CONSTRAINT "user_username_unique" UNIQUE("username")
);

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "name" text NOT NULL;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "email" text NOT NULL;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "email_verified" boolean DEFAULT false NOT NULL;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "image" text;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "username" text;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "display_username" text;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "account_status" text DEFAULT 'pendiente' NOT NULL;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "is_super_admin" boolean DEFAULT false NOT NULL;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "reviewed_by_id" text;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "reviewed_at" timestamp with time zone;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "review_note" text;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"model" text NOT NULL,
	"plate" text NOT NULL,
	"type" text NOT NULL,
	"status" text DEFAULT 'disponible' NOT NULL,
	"assigned_employee_id" uuid,
	"notes" text,
	"created_by_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "verification" ADD COLUMN IF NOT EXISTS "identifier" text NOT NULL;

ALTER TABLE "verification" ADD COLUMN IF NOT EXISTS "value" text NOT NULL;

ALTER TABLE "verification" ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone NOT NULL;

ALTER TABLE "verification" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

ALTER TABLE "verification" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'account_user_id_user_id_fk') THEN
    ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'audit_logs_actor_user_id_user_id_fk') THEN
    ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bot_settings_updated_by_id_user_id_fk') THEN
    ALTER TABLE "bot_settings" ADD CONSTRAINT "bot_settings_updated_by_id_user_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'candidates_employee_id_employees_id_fk') THEN
    ALTER TABLE "candidates" ADD CONSTRAINT "candidates_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'candidates_created_by_id_user_id_fk') THEN
    ALTER TABLE "candidates" ADD CONSTRAINT "candidates_created_by_id_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'discipline_records_employee_id_employees_id_fk') THEN
    ALTER TABLE "discipline_records" ADD CONSTRAINT "discipline_records_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'discipline_records_responsible_user_id_user_id_fk') THEN
    ALTER TABLE "discipline_records" ADD CONSTRAINT "discipline_records_responsible_user_id_user_id_fk" FOREIGN KEY ("responsible_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_request_events_request_id_employee_requests_id_fk') THEN
    ALTER TABLE "employee_request_events" ADD CONSTRAINT "employee_request_events_request_id_employee_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."employee_requests"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_request_events_actor_user_id_user_id_fk') THEN
    ALTER TABLE "employee_request_events" ADD CONSTRAINT "employee_request_events_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_request_files_request_id_employee_requests_id_fk') THEN
    ALTER TABLE "employee_request_files" ADD CONSTRAINT "employee_request_files_request_id_employee_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."employee_requests"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_request_files_file_id_files_id_fk') THEN
    ALTER TABLE "employee_request_files" ADD CONSTRAINT "employee_request_files_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_requests_employee_id_employees_id_fk') THEN
    ALTER TABLE "employee_requests" ADD CONSTRAINT "employee_requests_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_requests_reviewed_by_id_user_id_fk') THEN
    ALTER TABLE "employee_requests" ADD CONSTRAINT "employee_requests_reviewed_by_id_user_id_fk" FOREIGN KEY ("reviewed_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_requests_created_by_id_user_id_fk') THEN
    ALTER TABLE "employee_requests" ADD CONSTRAINT "employee_requests_created_by_id_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employees_rank_id_ranks_id_fk') THEN
    ALTER TABLE "employees" ADD CONSTRAINT "employees_rank_id_ranks_id_fk" FOREIGN KEY ("rank_id") REFERENCES "public"."ranks"("id") ON DELETE restrict ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employees_photo_file_id_files_id_fk') THEN
    ALTER TABLE "employees" ADD CONSTRAINT "employees_photo_file_id_files_id_fk" FOREIGN KEY ("photo_file_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employees_user_id_user_id_fk') THEN
    ALTER TABLE "employees" ADD CONSTRAINT "employees_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employees_created_by_id_user_id_fk') THEN
    ALTER TABLE "employees" ADD CONSTRAINT "employees_created_by_id_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'files_uploaded_by_id_user_id_fk') THEN
    ALTER TABLE "files" ADD CONSTRAINT "files_uploaded_by_id_user_id_fk" FOREIGN KEY ("uploaded_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'finance_transactions_employee_id_employees_id_fk') THEN
    ALTER TABLE "finance_transactions" ADD CONSTRAINT "finance_transactions_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'finance_transactions_created_by_id_user_id_fk') THEN
    ALTER TABLE "finance_transactions" ADD CONSTRAINT "finance_transactions_created_by_id_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notices_author_id_user_id_fk') THEN
    ALTER TABLE "notices" ADD CONSTRAINT "notices_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notifications_user_id_user_id_fk') THEN
    ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'operation_participants_operation_id_operations_id_fk') THEN
    ALTER TABLE "operation_participants" ADD CONSTRAINT "operation_participants_operation_id_operations_id_fk" FOREIGN KEY ("operation_id") REFERENCES "public"."operations"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'operation_participants_employee_id_employees_id_fk') THEN
    ALTER TABLE "operation_participants" ADD CONSTRAINT "operation_participants_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'operations_responsible_id_employees_id_fk') THEN
    ALTER TABLE "operations" ADD CONSTRAINT "operations_responsible_id_employees_id_fk" FOREIGN KEY ("responsible_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'operations_vehicle_id_vehicles_id_fk') THEN
    ALTER TABLE "operations" ADD CONSTRAINT "operations_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'operations_created_by_id_user_id_fk') THEN
    ALTER TABLE "operations" ADD CONSTRAINT "operations_created_by_id_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'platform_settings_updated_by_id_user_id_fk') THEN
    ALTER TABLE "platform_settings" ADD CONSTRAINT "platform_settings_updated_by_id_user_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rank_permissions_rank_id_ranks_id_fk') THEN
    ALTER TABLE "rank_permissions" ADD CONSTRAINT "rank_permissions_rank_id_ranks_id_fk" FOREIGN KEY ("rank_id") REFERENCES "public"."ranks"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'session_user_id_user_id_fk') THEN
    ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vehicles_assigned_employee_id_employees_id_fk') THEN
    ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_assigned_employee_id_employees_id_fk" FOREIGN KEY ("assigned_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vehicles_created_by_id_user_id_fk') THEN
    ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_created_by_id_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "account_userId_idx" ON "account" USING btree ("user_id");

CREATE INDEX IF NOT EXISTS "audit_created_idx" ON "audit_logs" USING btree ("created_at");

CREATE INDEX IF NOT EXISTS "audit_entity_idx" ON "audit_logs" USING btree ("entity_type","entity_id");

CREATE INDEX IF NOT EXISTS "candidates_status_idx" ON "candidates" USING btree ("status");

CREATE INDEX IF NOT EXISTS "discipline_employee_idx" ON "discipline_records" USING btree ("employee_id");

CREATE INDEX IF NOT EXISTS "request_events_request_idx" ON "employee_request_events" USING btree ("request_id");

CREATE INDEX IF NOT EXISTS "requests_employee_idx" ON "employee_requests" USING btree ("employee_id");

CREATE INDEX IF NOT EXISTS "requests_status_idx" ON "employee_requests" USING btree ("status");

CREATE UNIQUE INDEX IF NOT EXISTS "employees_discord_username_uq" ON "employees" USING btree ("discord_username");

CREATE UNIQUE INDEX IF NOT EXISTS "employees_badge_number_uq" ON "employees" USING btree ("badge_number") WHERE "employees"."badge_number" is not null;

CREATE INDEX IF NOT EXISTS "employees_rank_idx" ON "employees" USING btree ("rank_id");

CREATE INDEX IF NOT EXISTS "employees_status_idx" ON "employees" USING btree ("status");

CREATE INDEX IF NOT EXISTS "files_uploaded_by_idx" ON "files" USING btree ("uploaded_by_id");

CREATE INDEX IF NOT EXISTS "finance_date_idx" ON "finance_transactions" USING btree ("date");

CREATE INDEX IF NOT EXISTS "notices_status_idx" ON "notices" USING btree ("status","published_at");

CREATE INDEX IF NOT EXISTS "notifications_user_idx" ON "notifications" USING btree ("user_id","read_at","created_at");

CREATE INDEX IF NOT EXISTS "operations_status_idx" ON "operations" USING btree ("status");

CREATE INDEX IF NOT EXISTS "operations_scheduled_idx" ON "operations" USING btree ("scheduled_at");

CREATE INDEX IF NOT EXISTS "session_userId_idx" ON "session" USING btree ("user_id");

CREATE INDEX IF NOT EXISTS "user_account_status_idx" ON "user" USING btree ("account_status");

CREATE UNIQUE INDEX IF NOT EXISTS "vehicles_plate_uq" ON "vehicles" USING btree ("plate");

CREATE INDEX IF NOT EXISTS "verification_identifier_idx" ON "verification" USING btree ("identifier");

-- ---------------------------------------------------------------------
-- 0001_datos_base
-- ---------------------------------------------------------------------
-- Datos base de configuración (no son datos de demostración):
-- jerarquía oficial, matriz de permisos por defecto y filas únicas de configuración.
INSERT INTO "ranks" ("name", "position") VALUES
  ('Cúpula', 1),
  ('CEO', 2),
  ('Director', 3),
  ('Sub Director', 4),
  ('Coordinador', 5),
  ('Supervisor', 6),
  ('RRHH', 7),
  ('Oficial III', 8),
  ('Oficial II', 9),
  ('Oficial I', 10),
  ('En Prácticas', 11)
ON CONFLICT ("name") DO NOTHING;

INSERT INTO "rank_permissions" ("rank_id", "permission")
SELECT r."id", v.permission FROM (VALUES
  ('Cúpula', 'personal.ver'),
  ('Cúpula', 'personal.crear'),
  ('Cúpula', 'personal.editar'),
  ('Cúpula', 'personal.eliminar'),
  ('Cúpula', 'personal.rangos'),
  ('Cúpula', 'personal.estados'),
  ('Cúpula', 'cuentas.gestionar'),
  ('Cúpula', 'operaciones.ver'),
  ('Cúpula', 'operaciones.gestionar'),
  ('Cúpula', 'vehiculos.ver'),
  ('Cúpula', 'vehiculos.gestionar'),
  ('Cúpula', 'finanzas.ver'),
  ('Cúpula', 'finanzas.gestionar'),
  ('Cúpula', 'disciplina.ver'),
  ('Cúpula', 'disciplina.gestionar'),
  ('Cúpula', 'comunicados.gestionar'),
  ('Cúpula', 'solicitudes.revisar'),
  ('Cúpula', 'rrhh.gestionar'),
  ('Cúpula', 'bot.gestionar'),
  ('Cúpula', 'auditoria.ver'),
  ('Cúpula', 'configuracion.gestionar'),
  ('CEO', 'personal.ver'),
  ('CEO', 'personal.crear'),
  ('CEO', 'personal.editar'),
  ('CEO', 'personal.eliminar'),
  ('CEO', 'personal.rangos'),
  ('CEO', 'personal.estados'),
  ('CEO', 'cuentas.gestionar'),
  ('CEO', 'operaciones.ver'),
  ('CEO', 'operaciones.gestionar'),
  ('CEO', 'vehiculos.ver'),
  ('CEO', 'vehiculos.gestionar'),
  ('CEO', 'finanzas.ver'),
  ('CEO', 'finanzas.gestionar'),
  ('CEO', 'disciplina.ver'),
  ('CEO', 'disciplina.gestionar'),
  ('CEO', 'comunicados.gestionar'),
  ('CEO', 'solicitudes.revisar'),
  ('CEO', 'rrhh.gestionar'),
  ('CEO', 'bot.gestionar'),
  ('CEO', 'auditoria.ver'),
  ('CEO', 'configuracion.gestionar'),
  ('Director', 'personal.ver'),
  ('Director', 'personal.crear'),
  ('Director', 'personal.editar'),
  ('Director', 'personal.eliminar'),
  ('Director', 'personal.rangos'),
  ('Director', 'personal.estados'),
  ('Director', 'cuentas.gestionar'),
  ('Director', 'operaciones.ver'),
  ('Director', 'operaciones.gestionar'),
  ('Director', 'vehiculos.ver'),
  ('Director', 'vehiculos.gestionar'),
  ('Director', 'finanzas.ver'),
  ('Director', 'finanzas.gestionar'),
  ('Director', 'disciplina.ver'),
  ('Director', 'disciplina.gestionar'),
  ('Director', 'comunicados.gestionar'),
  ('Director', 'solicitudes.revisar'),
  ('Director', 'rrhh.gestionar'),
  ('Director', 'bot.gestionar'),
  ('Director', 'auditoria.ver'),
  ('Sub Director', 'personal.ver'),
  ('Sub Director', 'operaciones.ver'),
  ('Sub Director', 'vehiculos.ver'),
  ('Sub Director', 'personal.crear'),
  ('Sub Director', 'personal.editar'),
  ('Sub Director', 'personal.estados'),
  ('Sub Director', 'operaciones.gestionar'),
  ('Sub Director', 'vehiculos.gestionar'),
  ('Sub Director', 'finanzas.ver'),
  ('Sub Director', 'disciplina.ver'),
  ('Sub Director', 'disciplina.gestionar'),
  ('Sub Director', 'comunicados.gestionar'),
  ('Sub Director', 'solicitudes.revisar'),
  ('Sub Director', 'rrhh.gestionar'),
  ('Sub Director', 'personal.rangos'),
  ('Sub Director', 'cuentas.gestionar'),
  ('Sub Director', 'finanzas.gestionar'),
  ('Sub Director', 'auditoria.ver'),
  ('Coordinador', 'personal.ver'),
  ('Coordinador', 'operaciones.ver'),
  ('Coordinador', 'vehiculos.ver'),
  ('Coordinador', 'personal.crear'),
  ('Coordinador', 'personal.editar'),
  ('Coordinador', 'personal.estados'),
  ('Coordinador', 'operaciones.gestionar'),
  ('Coordinador', 'vehiculos.gestionar'),
  ('Coordinador', 'finanzas.ver'),
  ('Coordinador', 'disciplina.ver'),
  ('Coordinador', 'disciplina.gestionar'),
  ('Coordinador', 'comunicados.gestionar'),
  ('Coordinador', 'solicitudes.revisar'),
  ('Coordinador', 'rrhh.gestionar'),
  ('Supervisor', 'personal.ver'),
  ('Supervisor', 'operaciones.ver'),
  ('Supervisor', 'vehiculos.ver'),
  ('Supervisor', 'personal.estados'),
  ('Supervisor', 'operaciones.gestionar'),
  ('Supervisor', 'vehiculos.gestionar'),
  ('Supervisor', 'disciplina.ver'),
  ('Supervisor', 'disciplina.gestionar'),
  ('Supervisor', 'solicitudes.revisar'),
  ('RRHH', 'personal.ver'),
  ('RRHH', 'personal.crear'),
  ('RRHH', 'personal.editar'),
  ('RRHH', 'personal.estados'),
  ('RRHH', 'cuentas.gestionar'),
  ('RRHH', 'disciplina.ver'),
  ('RRHH', 'disciplina.gestionar'),
  ('RRHH', 'solicitudes.revisar'),
  ('RRHH', 'rrhh.gestionar'),
  ('RRHH', 'comunicados.gestionar'),
  ('Oficial III', 'personal.ver'),
  ('Oficial III', 'operaciones.ver'),
  ('Oficial III', 'vehiculos.ver'),
  ('Oficial II', 'personal.ver'),
  ('Oficial II', 'operaciones.ver'),
  ('Oficial II', 'vehiculos.ver'),
  ('Oficial I', 'personal.ver'),
  ('Oficial I', 'operaciones.ver'),
  ('Oficial I', 'vehiculos.ver'),
  ('En Prácticas', 'personal.ver'),
  ('En Prácticas', 'operaciones.ver')
) AS v(rank_name, permission)
JOIN "ranks" r ON r."name" = v.rank_name
ON CONFLICT DO NOTHING;

INSERT INTO "platform_settings" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;

INSERT INTO "bot_settings" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;

-- ---------------------------------------------------------------------
-- 0002_adaptar_base_existente
-- ---------------------------------------------------------------------
-- Importa las fichas de la tabla "employees" anterior (renombrada a "employees_legacy" en 0000).
-- No borra nada: la tabla anterior queda intacta como respaldo.
--   * Se importan las filas marcadas como aprobadas (o todas, si la tabla no tiene esa columna).
--   * El rango se toma por nombre; si no coincide con la jerarquía oficial, queda "En Prácticas".
--   * Las fichas importadas quedan en estado "Activo".
--   * Las cuentas existentes con el mismo usuario se vinculan a su ficha y quedan aprobadas.
-- Si no existe "employees_legacy", no hace nada.
DO $$
DECLARE
  c_name text;
  c_user text;
  c_rank text;
  c_appr text;
  c_created text;
  imported integer := 0;
  approved_accounts integer := 0;
BEGIN
  IF to_regclass('public.employees_legacy') IS NULL THEN
    RETURN;
  END IF;

  SELECT column_name INTO c_name FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'employees_legacy'
     AND column_name IN ('name', 'nombre', 'full_name', 'nombre_completo') ORDER BY column_name LIMIT 1;
  SELECT column_name INTO c_user FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'employees_legacy'
     AND column_name IN ('username', 'nombre_de_usuario', 'discord_username', 'usuario') ORDER BY column_name LIMIT 1;
  SELECT column_name INTO c_rank FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'employees_legacy'
     AND column_name IN ('rank', 'rango') LIMIT 1;
  SELECT column_name INTO c_appr FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'employees_legacy'
     AND column_name IN ('approved', 'aprobado') AND data_type = 'boolean' LIMIT 1;
  SELECT column_name INTO c_created FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'employees_legacy'
     AND column_name IN ('created_at', 'creado_en') LIMIT 1;

  IF c_name IS NULL OR c_user IS NULL THEN
    RAISE NOTICE 'employees_legacy: no se encontraron las columnas de nombre y usuario; no se importa nada.';
    RETURN;
  END IF;

  EXECUTE format(
    'INSERT INTO employees (full_name, discord_username, rank_id, status, joined_at, notes)
     SELECT trim(l.%1$I::text),
            lower(trim(l.%2$I::text)),
            coalesce(%3$s, (SELECT id FROM ranks WHERE name = %4$L)),
            %5$L,
            %6$s,
            %7$L
       FROM employees_legacy l
      WHERE coalesce(trim(l.%2$I::text), %8$L) <> %8$L
        AND coalesce(trim(l.%1$I::text), %8$L) <> %8$L
        AND %9$s
     ON CONFLICT DO NOTHING',
    c_name,
    c_user,
    CASE WHEN c_rank IS NULL THEN 'NULL'
         ELSE format('(SELECT r.id FROM ranks r WHERE lower(r.name) = lower(trim(l.%I::text)))', c_rank) END,
    'En Prácticas',
    'activo',
    CASE WHEN c_created IS NULL THEN 'current_date'
         ELSE format('coalesce(l.%I::date, current_date)', c_created) END,
    'Importado de la base de datos anterior.',
    '',
    CASE WHEN c_appr IS NULL THEN 'true' ELSE format('l.%I IS TRUE', c_appr) END
  );
  GET DIAGNOSTICS imported = ROW_COUNT;

  -- Vincula las cuentas existentes con el mismo usuario (sin duplicar vínculos).
  UPDATE employees e
     SET user_id = u.id
    FROM "user" u
   WHERE e.user_id IS NULL
     AND e.notes = 'Importado de la base de datos anterior.'
     AND lower(u.username) = e.discord_username
     AND NOT EXISTS (SELECT 1 FROM employees x WHERE x.user_id = u.id);

  -- Esas cuentas ya estaban aprobadas en el sistema anterior.
  UPDATE "user" u
     SET account_status = 'aprobada',
         reviewed_at = now(),
         review_note = 'Aprobada en el sistema anterior (importación).'
   WHERE u.account_status = 'pendiente'
     AND EXISTS (SELECT 1 FROM employees e WHERE e.user_id = u.id AND e.notes = 'Importado de la base de datos anterior.');
  GET DIAGNOSTICS approved_accounts = ROW_COUNT;

  IF imported > 0 OR approved_accounts > 0 THEN
    INSERT INTO audit_logs (actor_name, action, entity_type, summary, metadata)
    VALUES (
      'Sistema',
      'migracion.importar',
      'empleado',
      format('Importó %s fichas de la base anterior y aprobó %s cuentas vinculadas', imported, approved_accounts),
      jsonb_build_object('fichas', imported, 'cuentas', approved_accounts)
    );
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 0003_seguridad_supabase
-- ---------------------------------------------------------------------
-- Seguridad para Supabase (inofensiva en Neon o PostgreSQL local).
-- Supabase publica el esquema "public" mediante su API REST (roles anon y authenticated).
-- La plataforma NO usa esa API: el servidor se conecta directamente con el rol postgres,
-- que omite RLS. Por eso se activa RLS sin políticas (nadie más puede leer ni escribir)
-- y se retiran los permisos de los roles públicos. Así las contraseñas, sesiones y datos
-- internos no quedan expuestos con la clave pública del proyecto.
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
    -- Tablas que se creen en el futuro tampoco quedan expuestas.
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- Registro de migraciones (para que "npm run db:migrate" no las repita)
-- ---------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS drizzle;
CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (id serial PRIMARY KEY, hash text NOT NULL, created_at bigint);
INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
SELECT '1020e80a9dba098e3f729581cd395bca05f25bda68956a1b7e8f706f5d58cf60', 1797916660750
WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1797916660750); -- 0000_inicial
INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
SELECT '8448cae31164f525099a5f12d21677a6489e2de8c60a81d2b16aceb756fc2a6a', 1797916663062
WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1797916663062); -- 0001_datos_base
INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
SELECT 'a723641b8cc7aa82b432d1dbc56b38dc33e328532b0302dfc2452099505aba9c', 1797916665061
WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1797916665061); -- 0002_adaptar_base_existente
INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
SELECT '832c5ffc8dc169295d5e5505aa0075ac9c16969830073e72caadf1b508a1a657', 1797919503673
WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1797919503673); -- 0003_seguridad_supabase

COMMIT;

-- Comprobación: debería mostrar 11 rangos y 124 permisos (o más, si ya los habías cambiado).
SELECT (SELECT count(*) FROM ranks) AS rangos,
       (SELECT count(*) FROM rank_permissions) AS permisos,
       (SELECT count(*) FROM employees) AS empleados,
       (SELECT count(*) FROM "user") AS cuentas;
