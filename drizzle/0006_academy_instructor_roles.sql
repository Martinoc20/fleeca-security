ALTER TABLE "employees"
  ADD COLUMN IF NOT EXISTS "instructor_types" text[] NOT NULL DEFAULT '{}'::text[];
