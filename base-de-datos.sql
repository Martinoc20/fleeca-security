-- FLEECA SECURITY · Script completo de base de datos
-- Pegar entero en el editor SQL de Supabase o Neon y ejecutar.
-- Generado a partir de drizzle/*.sql.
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
-- 0004_actividades_encargos
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "activities" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "type" text NOT NULL, "description" text, "vehicle_id" uuid REFERENCES "vehicles"("id") ON DELETE SET NULL, "image_file_id" uuid REFERENCES "files"("id") ON DELETE SET NULL, "performed_at" timestamptz NOT NULL DEFAULT now(), "created_by_id" text REFERENCES "user"("id") ON DELETE SET NULL, "created_at" timestamptz NOT NULL DEFAULT now(), "updated_at" timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS "activities_performed_idx" ON "activities" ("performed_at");
CREATE TABLE IF NOT EXISTS "activity_participants" ("activity_id" uuid NOT NULL REFERENCES "activities"("id") ON DELETE CASCADE, "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE, PRIMARY KEY ("activity_id","employee_id"));
CREATE TABLE IF NOT EXISTS "job_orders" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "title" text NOT NULL, "description" text, "vehicle_id" uuid REFERENCES "vehicles"("id") ON DELETE SET NULL, "image_file_id" uuid REFERENCES "files"("id") ON DELETE SET NULL, "status" text NOT NULL DEFAULT 'pendiente', "created_by_id" text REFERENCES "user"("id") ON DELETE SET NULL, "created_at" timestamptz NOT NULL DEFAULT now(), "updated_at" timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS "job_orders_created_idx" ON "job_orders" ("created_at");
CREATE TABLE IF NOT EXISTS "job_order_participants" ("job_order_id" uuid NOT NULL REFERENCES "job_orders"("id") ON DELETE CASCADE, "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE, PRIMARY KEY ("job_order_id","employee_id"));

-- Permisos nuevos para rangos existentes: los de consulta siguen la visibilidad
-- de Operaciones; los de gestión siguen la capacidad de gestionar Operaciones.
INSERT INTO "rank_permissions" ("rank_id", "permission")
SELECT rp."rank_id", 'actividades.ver'
FROM "rank_permissions" rp
WHERE rp."permission" = 'operaciones.ver'
ON CONFLICT DO NOTHING;

INSERT INTO "rank_permissions" ("rank_id", "permission")
SELECT rp."rank_id", 'encargos.ver'
FROM "rank_permissions" rp
WHERE rp."permission" = 'operaciones.ver'
ON CONFLICT DO NOTHING;

INSERT INTO "rank_permissions" ("rank_id", "permission")
SELECT rp."rank_id", 'actividades.gestionar'
FROM "rank_permissions" rp
WHERE rp."permission" = 'operaciones.gestionar'
ON CONFLICT DO NOTHING;

INSERT INTO "rank_permissions" ("rank_id", "permission")
SELECT rp."rank_id", 'encargos.gestionar'
FROM "rank_permissions" rp
WHERE rp."permission" = 'operaciones.gestionar'
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- 0005_roadmap_propuestas
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "roadmap_proposals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "category" text NOT NULL,
  "description" text NOT NULL,
  "status" text NOT NULL DEFAULT 'pendiente',
  "review_note" text,
  "reviewed_by_id" text REFERENCES "user"("id") ON DELETE SET NULL,
  "reviewed_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "roadmap_proposals_employee_idx" ON "roadmap_proposals" ("employee_id", "created_at");

CREATE INDEX IF NOT EXISTS "roadmap_proposals_status_idx" ON "roadmap_proposals" ("status", "created_at");

INSERT INTO "rank_permissions" ("rank_id", "permission")
SELECT "id", 'roadmap.gestionar' FROM "ranks" WHERE "position" <= 3
ON CONFLICT DO NOTHING;

ALTER TABLE "roadmap_proposals" ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "roadmap_proposals" FROM anon, authenticated;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 0006_academy_instructor_roles
-- ---------------------------------------------------------------------
ALTER TABLE "employees"
  ADD COLUMN IF NOT EXISTS "instructor_types" text[] NOT NULL DEFAULT '{}'::text[];

-- ---------------------------------------------------------------------
-- 0007_roadmap_versiones_editables
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "roadmap_versions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "version" text NOT NULL UNIQUE,
  "title" text NOT NULL,
  "description" text NOT NULL DEFAULT '',
  "status" text NOT NULL DEFAULT 'Planificada',
  "current" boolean NOT NULL DEFAULT false,
  "featured" boolean NOT NULL DEFAULT false,
  "icon" text NOT NULL DEFAULT 'Workflow',
  "items" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "sort_order" integer NOT NULL DEFAULT 0,
  "updated_by_id" text REFERENCES "user"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "roadmap_versions_sort_idx" ON "roadmap_versions" ("sort_order");

INSERT INTO "roadmap_versions" ("version","title","description","status","current","featured","icon","items","sort_order") VALUES
('2.1.0','Estructura y herramientas','La actualización actual de Fleeca Security.','Completada',true,false,'CheckCircle2','["Centro de RRHH y guía de contratación.","Expedientes e historial del personal.","Notificaciones y solicitudes administrativas.","Gestión avanzada de vehículos y auditoría.","Dashboard renovado y herramientas de Cúpula."]'::jsonb,0),
('2.2.0','Automatización','Menos tareas manuales y mejor conexión con Discord.','Planificada',false,false,'Workflow','["Notificaciones automáticas de ascensos.","Avisos de ausencias y bajas de actividad.","Recordatorios de encargos.","Comandos administrativos.","Citaciones automatizadas para reclutamiento."]'::jsonb,1),
('2.3.0','Desarrollo empresarial','Formación, crecimiento y desarrollo del personal.','Planificada',false,true,'GraduationCap','["Fleeca Academy: academia interna de formación.","Formación teórica en protocolos de seguridad, prevención y responsabilidades.","Cursos internos para RRHH y formación administrativa.","Instructores autorizados, sesiones, asistencia y evaluaciones.","Constancias de formación vinculadas al expediente del empleado.","Requisitos formativos para optar a determinados ascensos.","Gestión y seguimiento de departamentos."]'::jsonb,2),
('2.4.0','Experiencia del empleado','Una plataforma más personal y útil para cada integrante.','Planificada',false,false,'Sparkles','["Perfiles personalizables.","Reconocimientos visibles e historial laboral.","Centro de notificaciones mejorado.","Biblioteca de documentos y tutoriales."]'::jsonb,3),
('2.5.0','Gestión avanzada','Más herramientas para administrar los recursos de Fleeca.','Planificada',false,false,'Building2','["Administración de departamentos.","Gestión de recursos empresariales.","Seguimiento del mantenimiento de vehículos.","Informes administrativos y exportación de reportes.","Estadísticas históricas."]'::jsonb,4)
ON CONFLICT ("version") DO NOTHING;

ALTER TABLE "roadmap_versions" ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "roadmap_versions" FROM anon, authenticated;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 0008_fleeca_academy_completa
-- ---------------------------------------------------------------------
-- Fleeca Academy: cursos, sesiones, inscripciones, asistencia, evaluaciones y certificaciones.
CREATE TABLE IF NOT EXISTS academy_courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  title text NOT NULL,
  category text NOT NULL,
  level text NOT NULL DEFAULT 'Formación interna',
  description text NOT NULL,
  instructor_type text,
  active boolean NOT NULL DEFAULT true,
  created_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS academy_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES academy_courses(id) ON DELETE CASCADE,
  instructor_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  location text,
  capacity integer NOT NULL DEFAULT 10 CHECK (capacity BETWEEN 1 AND 100),
  status text NOT NULL DEFAULT 'programada' CHECK (status IN ('programada','en_curso','finalizada','cancelada')),
  notes text,
  created_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS academy_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES academy_sessions(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente','aprobada','rechazada','retirada')),
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  UNIQUE(session_id, employee_id)
);
CREATE TABLE IF NOT EXISTS academy_attendance (
  enrollment_id uuid PRIMARY KEY REFERENCES academy_enrollments(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('presente','ausente','justificado')),
  notes text,
  recorded_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS academy_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL UNIQUE REFERENCES academy_enrollments(id) ON DELETE CASCADE,
  score numeric(5,2) CHECK (score BETWEEN 0 AND 100),
  passed boolean NOT NULL,
  feedback text,
  evaluated_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  evaluated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS academy_certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL UNIQUE REFERENCES academy_enrollments(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  status text NOT NULL DEFAULT 'vigente' CHECK (status IN ('vigente','revocada','vencida')),
  issued_by_id text REFERENCES "user"(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS academy_sessions_course_idx ON academy_sessions(course_id, starts_at);
CREATE INDEX IF NOT EXISTS academy_sessions_instructor_idx ON academy_sessions(instructor_id);
CREATE INDEX IF NOT EXISTS academy_enrollments_employee_idx ON academy_enrollments(employee_id, enrolled_at DESC);
CREATE INDEX IF NOT EXISTS academy_enrollments_session_idx ON academy_enrollments(session_id, status);
CREATE INDEX IF NOT EXISTS academy_certifications_code_idx ON academy_certifications(code);
ALTER TABLE academy_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE academy_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE academy_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE academy_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE academy_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE academy_certifications ENABLE ROW LEVEL SECURITY;

INSERT INTO academy_courses (code,title,category,level,description,instructor_type)
VALUES
 ('FKA-001','Certificación Taser','Seguridad','Certificación','Formación supervisada centrada en responsabilidades, prevención, protocolos institucionales y evaluación de conocimientos.','taser'),
 ('FKA-002','Certificación de porra','Seguridad','Certificación','Formación supervisada sobre normativa interna, prevención de riesgos, proporcionalidad y responsabilidades del personal.','porra'),
 ('FKA-003','Formación en Recursos Humanos','RRHH','Formación interna','Procesos de selección, entrevistas, incorporación, acompañamiento y gestión documental del personal.','rrhh'),
 ('FKA-004','Formación administrativa','Administración','Desarrollo profesional','Organización de equipos, seguimiento de actividades, comunicación institucional y toma responsable de decisiones.','administrativo')
ON CONFLICT (code) DO NOTHING;

-- ---------------------------------------------------------------------
-- 0009_divisiones
-- ---------------------------------------------------------------------
-- Sistema de divisiones, rangos, membresías y oposiciones.
CREATE TABLE IF NOT EXISTS divisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  leader_employee_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  active boolean NOT NULL DEFAULT true,
  created_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS division_ranks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id uuid NOT NULL REFERENCES divisions(id) ON DELETE CASCADE,
  name text NOT NULL,
  position integer NOT NULL DEFAULT 1,
  permissions jsonb NOT NULL DEFAULT '[]'::jsonb,
  UNIQUE(division_id,name),
  UNIQUE(division_id,position)
);
CREATE TABLE IF NOT EXISTS division_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id uuid NOT NULL REFERENCES divisions(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  rank_id uuid REFERENCES division_ranks(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'activo' CHECK(status IN ('activo','suspendido','retirado')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(division_id,employee_id)
);
CREATE TABLE IF NOT EXISTS division_oppositions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id uuid NOT NULL REFERENCES divisions(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  requirements text NOT NULL DEFAULT '',
  form_schema jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'abierta' CHECK(status IN ('abierta','cerrada')),
  opens_at timestamptz NOT NULL DEFAULT now(),
  closes_at timestamptz,
  created_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS division_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opposition_id uuid NOT NULL REFERENCES division_oppositions(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pendiente' CHECK(status IN ('pendiente','aceptada','rechazada')),
  review_note text,
  reviewed_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(opposition_id,employee_id)
);
CREATE INDEX IF NOT EXISTS divisions_leader_idx ON divisions(leader_employee_id);
CREATE INDEX IF NOT EXISTS division_memberships_employee_idx ON division_memberships(employee_id,status);
CREATE INDEX IF NOT EXISTS division_oppositions_division_idx ON division_oppositions(division_id,status);
CREATE INDEX IF NOT EXISTS division_applications_opposition_idx ON division_applications(opposition_id,status);
ALTER TABLE divisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE division_ranks ENABLE ROW LEVEL SECURITY;
ALTER TABLE division_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE division_oppositions ENABLE ROW LEVEL SECURITY;
ALTER TABLE division_applications ENABLE ROW LEVEL SECURITY;
INSERT INTO divisions(code,name,description) VALUES
 ('PR','Public Relations','Imagen institucional, relaciones externas, comunicados y eventos.'),
 ('TD','Tactical Division','Seguridad especializada y coordinación de servicios tácticos.'),
 ('RRD','Rapid Response Division','Respuesta rápida, apoyo móvil y coordinación de unidades.'),
 ('EPD','Executive Protection Division','Protección ejecutiva, escoltas y acompañamientos.'),
 ('IFA','Instructors Fleeca Academy','Formación, capacitación, evaluaciones y certificaciones.')
ON CONFLICT(code) DO NOTHING;

-- ---------------------------------------------------------------------
-- 0010_fleeca_lab_system_user
-- ---------------------------------------------------------------------
-- Identidad técnica usada por Fleeca Lab tras retirar las cuentas individuales.
-- No permite iniciar sesión: solo satisface las relaciones internas de auditoría y autoría.
INSERT INTO "user" (id,name,email,email_verified,username,display_username,account_status,is_super_admin,created_at,updated_at)
VALUES ('fleeca-lab-system','Fleeca Lab','fleeca-lab@internal.invalid',true,'fleeca-lab','Fleeca Lab','aprobada',true,now(),now())
ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,account_status='aprobada',is_super_admin=true,updated_at=now();

-- ---------------------------------------------------------------------
-- 0011_division_application_files
-- ---------------------------------------------------------------------
-- Adjuntos privados asociados a solicitudes de ingreso a divisiones.
CREATE TABLE IF NOT EXISTS division_application_files (
  application_id uuid NOT NULL REFERENCES division_applications(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  PRIMARY KEY (application_id, file_id)
);
CREATE INDEX IF NOT EXISTS division_application_files_file_idx ON division_application_files(file_id);

-- ---------------------------------------------------------------------
-- 0012_fleeca_lab_test_profiles
-- ---------------------------------------------------------------------
-- Perfiles de prueba de Fleeca Lab: una ficha por cada rango.
-- No vincular a cuentas reales ni utilizar en producción.
INSERT INTO employees (full_name, discord_username, rank_id, status, joined_at, created_by_id, created_at, updated_at)
SELECT seed.full_name, seed.discord_username, ranks.id, 'activo', CURRENT_DATE, NULL, now(), now()
FROM (VALUES
  ('LAB · Cúpula', 'lab-test-rank-1', 'Cúpula'),
  ('LAB · CEO', 'lab-test-rank-2', 'CEO'),
  ('LAB · Director', 'lab-test-rank-3', 'Director'),
  ('LAB · Sub Director', 'lab-test-rank-4', 'Sub Director'),
  ('LAB · Coordinador', 'lab-test-rank-5', 'Coordinador'),
  ('LAB · Supervisor', 'lab-test-rank-6', 'Supervisor'),
  ('LAB · RRHH', 'lab-test-rank-7', 'RRHH'),
  ('LAB · Oficial III', 'lab-test-rank-8', 'Oficial III'),
  ('LAB · Oficial II', 'lab-test-rank-9', 'Oficial II'),
  ('LAB · Oficial I', 'lab-test-rank-10', 'Oficial I'),
  ('LAB · En Prácticas', 'lab-test-rank-11', 'En Prácticas')
) AS seed(full_name, discord_username, rank_name)
JOIN ranks ON ranks.name = seed.rank_name
ON CONFLICT (discord_username) DO UPDATE
SET full_name = EXCLUDED.full_name, rank_id = EXCLUDED.rank_id, updated_at = now();

-- ---------------------------------------------------------------------
-- 0013_division_workspaces
-- ---------------------------------------------------------------------
-- 0013: workspace interno de divisiones, rangos, manuales y comunicación.
-- Los permisos de división son independientes de los rangos generales de Fleeca.
INSERT INTO division_ranks (division_id, name, position, permissions)
SELECT d.id, r.name, r.position, r.permissions::jsonb
FROM divisions d
JOIN (VALUES
 ('PR','Director of Public Relations',1,'["members.view","members.manage","ranks.manage","applications.review","announcements.manage","records.manage","manual.manage","settings.manage"]'),
 ('PR','Deputy Director of Public Relations',2,'["members.view","members.manage","applications.review","announcements.manage","records.manage","manual.manage"]'),
 ('PR','PR Supervisor',3,'["members.view","applications.review","records.manage","manual.manage"]'),
 ('PR','PR Specialist',4,'["members.view","records.manage","manual.view"]'),
 ('PR','PR Agent',5,'["members.view","manual.view"]'),
 ('PR','PR Trainee',6,'["manual.view"]'),
 ('TD','TD Commander',1,'["members.view","members.manage","ranks.manage","applications.review","announcements.manage","records.manage","manual.manage","settings.manage"]'),
 ('TD','Deputy TD Commander',2,'["members.view","members.manage","applications.review","announcements.manage","records.manage","manual.manage"]'),
 ('TD','TD Supervisor',3,'["members.view","applications.review","records.manage","manual.manage"]'),
 ('TD','TD Sergeant',4,'["members.view","records.manage","manual.view"]'),
 ('TD','TD Operator',5,'["members.view","manual.view"]'),
 ('TD','TD Trainee',6,'["manual.view"]'),
 ('RRD','RRD Commander',1,'["members.view","members.manage","ranks.manage","applications.review","announcements.manage","records.manage","manual.manage","settings.manage"]'),
 ('RRD','Deputy RRD Commander',2,'["members.view","members.manage","applications.review","announcements.manage","records.manage","manual.manage"]'),
 ('RRD','RRD Supervisor',3,'["members.view","applications.review","records.manage","manual.manage"]'),
 ('RRD','RRD Sergeant',4,'["members.view","records.manage","manual.view"]'),
 ('RRD','RRD Operator',5,'["members.view","manual.view"]'),
 ('RRD','RRD Trainee',6,'["manual.view"]'),
 ('EPD','EPD Director',1,'["members.view","members.manage","ranks.manage","applications.review","announcements.manage","records.manage","manual.manage","settings.manage"]'),
 ('EPD','Deputy EPD Director',2,'["members.view","members.manage","applications.review","announcements.manage","records.manage","manual.manage"]'),
 ('EPD','EPD Supervisor',3,'["members.view","applications.review","records.manage","manual.manage"]'),
 ('EPD','EPD Coordinator',4,'["members.view","records.manage","manual.view"]'),
 ('EPD','EPD Agent',5,'["members.view","manual.view"]'),
 ('EPD','EPD Trainee',6,'["manual.view"]'),
 ('IFA','FJT',4,'["members.view","manual.view"]'),
 ('IFA','FT',3,'["members.view","manual.view","records.manage"]'),
 ('IFA','SFT',2,'["members.view","manual.view","records.manage","applications.review","academy.manage"]'),
 ('IFA','MFT',1,'["members.view","manual.view","records.manage","applications.review","announcements.manage","manual.manage","ranks.manage","members.manage","settings.manage","academy.manage"]')
) AS r(code,name,position,permissions) ON d.code=r.code
ON CONFLICT (division_id,name) DO NOTHING;

-- Las membresías aceptadas anteriormente reciben el rango de entrada de su división.
UPDATE division_memberships m
SET rank_id = (
  SELECT dr.id FROM division_ranks dr
  WHERE dr.division_id=m.division_id
  ORDER BY dr.position DESC LIMIT 1
)
WHERE m.rank_id IS NULL;

CREATE TABLE IF NOT EXISTS division_manuals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id uuid NOT NULL REFERENCES divisions(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
  title text NOT NULL DEFAULT 'Division Manual',
  version text NOT NULL DEFAULT '1.0',
  is_current boolean NOT NULL DEFAULT true,
  uploaded_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS division_manual_one_current_idx
  ON division_manuals(division_id) WHERE is_current=true;
CREATE INDEX IF NOT EXISTS division_manuals_division_idx ON division_manuals(division_id,created_at DESC);

CREATE TABLE IF NOT EXISTS division_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id uuid NOT NULL REFERENCES divisions(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  pinned boolean NOT NULL DEFAULT false,
  created_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS division_announcements_idx ON division_announcements(division_id,created_at DESC);

CREATE TABLE IF NOT EXISTS division_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id uuid NOT NULL REFERENCES divisions(id) ON DELETE CASCADE,
  record_type text NOT NULL CHECK(record_type IN ('assignment','activity','event','training','schedule','availability','design')),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS division_records_idx ON division_records(division_id,record_type,created_at DESC);

ALTER TABLE division_manuals ENABLE ROW LEVEL SECURITY;
ALTER TABLE division_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE division_records ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------
-- 0014_ifa_rank_hierarchy
-- ---------------------------------------------------------------------
-- 0014: normaliza la jerarquía IFA para bases que ejecutaron una versión previa de 0013.
DO $$
DECLARE ifa_id uuid;
BEGIN
  SELECT id INTO ifa_id FROM divisions WHERE code='IFA' LIMIT 1;
  IF ifa_id IS NOT NULL THEN
    UPDATE division_ranks SET position=position+100
      WHERE division_id=ifa_id AND name IN ('FJT','FT','SFT','MFT');
    UPDATE division_ranks SET position=CASE name
      WHEN 'MFT' THEN 1 WHEN 'SFT' THEN 2 WHEN 'FT' THEN 3 WHEN 'FJT' THEN 4
      ELSE position END
      WHERE division_id=ifa_id AND name IN ('FJT','FT','SFT','MFT');
    UPDATE division_ranks SET permissions=(
      SELECT COALESCE(jsonb_agg(DISTINCT p.value),'[]'::jsonb)
      FROM jsonb_array_elements_text(division_ranks.permissions || '["academy.manage"]'::jsonb) AS p(value)
    ) WHERE division_id=ifa_id AND name IN ('SFT','MFT');
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 0015_departments_calendar
-- ---------------------------------------------------------------------
-- 0015: departamentos internos y calendario institucional.
CREATE TABLE IF NOT EXISTS departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  leader_employee_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  active boolean NOT NULL DEFAULT true,
  created_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS department_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'Member',
  status text NOT NULL DEFAULT 'activo' CHECK(status IN ('activo','suspendido','retirado')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(department_id,employee_id)
);
CREATE INDEX IF NOT EXISTS department_members_employee_idx ON department_memberships(employee_id,status);
CREATE TABLE IF NOT EXISTS institutional_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'general',
  location text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  visibility text NOT NULL DEFAULT 'all' CHECK(visibility IN ('all','management')),
  created_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS institutional_events_start_idx ON institutional_events(starts_at);
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE department_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE institutional_events ENABLE ROW LEVEL SECURITY;

INSERT INTO rank_permissions(rank_id,permission)
SELECT r.id,p.permission FROM ranks r
CROSS JOIN (VALUES ('departments.view'),('calendar.view')) AS p(permission)
ON CONFLICT DO NOTHING;
INSERT INTO rank_permissions(rank_id,permission)
SELECT r.id,p.permission FROM ranks r
CROSS JOIN (VALUES ('departments.manage'),('calendar.manage')) AS p(permission)
WHERE r.name IN ('Cúpula','CEO','Director','Sub Director','Coordinador')
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- 0016_academy_materials
-- ---------------------------------------------------------------------
-- 0016: biblioteca de materiales educativos de Fleeca Academy.
CREATE TABLE IF NOT EXISTS academy_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  file_id uuid NOT NULL UNIQUE REFERENCES files(id) ON DELETE RESTRICT,
  course_id uuid REFERENCES academy_courses(id) ON DELETE SET NULL,
  created_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS academy_materials_course_idx ON academy_materials(course_id,created_at DESC);
ALTER TABLE academy_materials ENABLE ROW LEVEL SECURITY;

-- Registro de migraciones
CREATE SCHEMA IF NOT EXISTS drizzle;
CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (id serial PRIMARY KEY, hash text NOT NULL, created_at bigint);
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT '1020e80a9dba098e3f729581cd395bca05f25bda68956a1b7e8f706f5d58cf60', 1797916660750 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1797916660750); -- 0000_inicial
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT '8448cae31164f525099a5f12d21677a6489e2de8c60a81d2b16aceb756fc2a6a', 1797916663062 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1797916663062); -- 0001_datos_base
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT 'a723641b8cc7aa82b432d1dbc56b38dc33e328532b0302dfc2452099505aba9c', 1797916665061 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1797916665061); -- 0002_adaptar_base_existente
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT '832c5ffc8dc169295d5e5505aa0075ac9c16969830073e72caadf1b508a1a657', 1797919503673 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1797919503673); -- 0003_seguridad_supabase
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT 'a2ead58eb11c74b253a3182036d751e3c4c494f7cc1d8c874a0282ddecd121ed', 1798437300000 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1798437300000); -- 0004_actividades_encargos
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT '231fcb3d0ad9c30a8a46696f2ce1330ee5df5208de5eca864300a54bc98fb090', 1798450800000 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1798450800000); -- 0005_roadmap_propuestas
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT '285aa68b2989fb4da71cdb4cb958b897454675b7251bde8041a7f3361861e132', 1798498584424 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1798498584424); -- 0006_academy_instructor_roles
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT '00b6f962ce0caec7aec1221e511fd67a7125e603d8f6f2ac257ec9f5b927781f', 1798500000000 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1798500000000); -- 0007_roadmap_versiones_editables
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT '7a75999fe12df9a25773c455a5d66e5d520eef156327f15e088868dafcedb9db', 1798503600000 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1798503600000); -- 0008_fleeca_academy_completa
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT '56b129bd9155a8178d8517be814d5c6268e47330311df0e5dbb061da48d08855', 1798803600000 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1798803600000); -- 0009_divisiones
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT 'fe7e138c253dc23d3515a3288a32ffa9dcf95e639f11257adaaf0d42935377b1', 1798807200000 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1798807200000); -- 0010_fleeca_lab_system_user
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT '653f11e15921bfc3652fe88fd6c7ed0ac9005c02634ccc6f77723dec3ec3e656', 1798810800000 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1798810800000); -- 0011_division_application_files
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT '558077d826a3132c6d7ea40bd19717c592a38e34b983238751aa0c8e6d6a6efd', 1798814400000 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1798814400000); -- 0012_fleeca_lab_test_profiles
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT '879f6dc662f8fc60f083aa358e8a7451755e5e7d2d1938103674a1ce5be29384', 1798818000000 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1798818000000); -- 0013_division_workspaces
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT '9f4577ed6069263b5ef67e62c8ae2924d5e121dacb45b341fff08c57271bdbbc', 1798821600000 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1798821600000); -- 0014_ifa_rank_hierarchy
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT '82099cc486bcd5893091d386f1c840d4b03707c1191b46aa49acb7b8072dbd7b', 1798825200000 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1798825200000); -- 0015_departments_calendar
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) SELECT 'c403d33034e8fcba610cd6b32fff2d33bc7b7be9312195fce964881ff2af8585', 1798828800000 WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1798828800000); -- 0016_academy_materials

COMMIT;

SELECT (SELECT count(*) FROM ranks) AS rangos, (SELECT count(*) FROM rank_permissions) AS permisos, (SELECT count(*) FROM employees) AS empleados, (SELECT count(*) FROM "user") AS cuentas;