-- Reparación de esquema para Fleeca Lab (Neon).
-- Rama: feature/fleeca-2.1.0
-- Ejecutar UNA SOLA VEZ en la base fleeca de Fleeca Lab, desde Neon SQL Editor.
-- Incluye migraciones 0003-0010 en orden, conservando los objetos existentes.
-- 0005 usa IF NOT EXISTS y conserva roadmap_proposals e índices existentes.
-- 0006 usa ADD COLUMN IF NOT EXISTS y conserva instructor_types existente.
-- 0003 habilita RLS; el rol de conexión comprobado neondb_owner tiene BYPASSRLS.
-- No ejecutar en producción.

BEGIN;


-- ===== 0003_seguridad_supabase =====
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

-- ===== 0004_actividades_encargos =====
CREATE TABLE IF NOT EXISTS "activities" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "type" text NOT NULL, "description" text, "vehicle_id" uuid REFERENCES "vehicles"("id") ON DELETE SET NULL, "image_file_id" uuid REFERENCES "files"("id") ON DELETE SET NULL, "performed_at" timestamptz NOT NULL DEFAULT now(), "created_by_id" text REFERENCES "user"("id") ON DELETE SET NULL, "created_at" timestamptz NOT NULL DEFAULT now(), "updated_at" timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS "activities_performed_idx" ON "activities" ("performed_at");
CREATE TABLE IF NOT EXISTS "activity_participants" ("activity_id" uuid NOT NULL REFERENCES "activities"("id") ON DELETE CASCADE, "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE, PRIMARY KEY ("activity_id","employee_id"));
CREATE TABLE IF NOT EXISTS "job_orders" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "title" text NOT NULL, "description" text, "vehicle_id" uuid REFERENCES "vehicles"("id") ON DELETE SET NULL, "image_file_id" uuid REFERENCES "files"("id") ON DELETE SET NULL, "status" text NOT NULL DEFAULT 'pendiente', "created_by_id" text REFERENCES "user"("id") ON DELETE SET NULL, "created_at" timestamptz NOT NULL DEFAULT now(), "updated_at" timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS "job_orders_created_idx" ON "job_orders" ("created_at");
CREATE TABLE IF NOT EXISTS "job_order_participants" ("job_order_id" uuid NOT NULL REFERENCES "job_orders"("id") ON DELETE CASCADE, "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE, PRIMARY KEY ("job_order_id","employee_id"));
--> statement-breakpoint
-- Permisos nuevos para rangos existentes: los de consulta siguen la visibilidad
-- de Operaciones; los de gestión siguen la capacidad de gestionar Operaciones.
INSERT INTO "rank_permissions" ("rank_id", "permission")
SELECT rp."rank_id", 'actividades.ver'
FROM "rank_permissions" rp
WHERE rp."permission" = 'operaciones.ver'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "rank_permissions" ("rank_id", "permission")
SELECT rp."rank_id", 'encargos.ver'
FROM "rank_permissions" rp
WHERE rp."permission" = 'operaciones.ver'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "rank_permissions" ("rank_id", "permission")
SELECT rp."rank_id", 'actividades.gestionar'
FROM "rank_permissions" rp
WHERE rp."permission" = 'operaciones.gestionar'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "rank_permissions" ("rank_id", "permission")
SELECT rp."rank_id", 'encargos.gestionar'
FROM "rank_permissions" rp
WHERE rp."permission" = 'operaciones.gestionar'
ON CONFLICT DO NOTHING;

-- ===== 0005_roadmap_propuestas =====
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
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "roadmap_proposals_employee_idx" ON "roadmap_proposals" ("employee_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "roadmap_proposals_status_idx" ON "roadmap_proposals" ("status", "created_at");
--> statement-breakpoint
INSERT INTO "rank_permissions" ("rank_id", "permission")
SELECT "id", 'roadmap.gestionar' FROM "ranks" WHERE "position" <= 3
ON CONFLICT DO NOTHING;
--> statement-breakpoint
ALTER TABLE "roadmap_proposals" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "roadmap_proposals" FROM anon, authenticated;
  END IF;
END $$;

-- ===== 0006_academy_instructor_roles =====
ALTER TABLE "employees"
  ADD COLUMN IF NOT EXISTS "instructor_types" text[] NOT NULL DEFAULT '{}'::text[];

-- ===== 0007_roadmap_versiones_editables =====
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
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "roadmap_versions_sort_idx" ON "roadmap_versions" ("sort_order");
--> statement-breakpoint
INSERT INTO "roadmap_versions" ("version","title","description","status","current","featured","icon","items","sort_order") VALUES
('2.1.0','Estructura y herramientas','La actualización actual de Fleeca Security.','Completada',true,false,'CheckCircle2','["Centro de RRHH y guía de contratación.","Expedientes e historial del personal.","Notificaciones y solicitudes administrativas.","Gestión avanzada de vehículos y auditoría.","Dashboard renovado y herramientas de Cúpula."]'::jsonb,0),
('2.2.0','Automatización','Menos tareas manuales y mejor conexión con Discord.','Planificada',false,false,'Workflow','["Notificaciones automáticas de ascensos.","Avisos de ausencias y bajas de actividad.","Recordatorios de encargos.","Comandos administrativos.","Citaciones automatizadas para reclutamiento."]'::jsonb,1),
('2.3.0','Desarrollo empresarial','Formación, crecimiento y desarrollo del personal.','Planificada',false,true,'GraduationCap','["Fleeca Academy: academia interna de formación.","Formación teórica en protocolos de seguridad, prevención y responsabilidades.","Cursos internos para RRHH y formación administrativa.","Instructores autorizados, sesiones, asistencia y evaluaciones.","Constancias de formación vinculadas al expediente del empleado.","Requisitos formativos para optar a determinados ascensos.","Gestión y seguimiento de departamentos."]'::jsonb,2),
('2.4.0','Experiencia del empleado','Una plataforma más personal y útil para cada integrante.','Planificada',false,false,'Sparkles','["Perfiles personalizables.","Reconocimientos visibles e historial laboral.","Centro de notificaciones mejorado.","Biblioteca de documentos y tutoriales."]'::jsonb,3),
('2.5.0','Gestión avanzada','Más herramientas para administrar los recursos de Fleeca.','Planificada',false,false,'Building2','["Administración de departamentos.","Gestión de recursos empresariales.","Seguimiento del mantenimiento de vehículos.","Informes administrativos y exportación de reportes.","Estadísticas históricas."]'::jsonb,4)
ON CONFLICT ("version") DO NOTHING;
--> statement-breakpoint
ALTER TABLE "roadmap_versions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "roadmap_versions" FROM anon, authenticated;
  END IF;
END $$;

-- ===== 0008_fleeca_academy_completa =====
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

-- ===== 0009_divisiones =====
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

-- ===== 0010_fleeca_lab_system_user =====
-- Identidad técnica usada por Fleeca Lab tras retirar las cuentas individuales.
-- No permite iniciar sesión: solo satisface las relaciones internas de auditoría y autoría.
INSERT INTO "user" (id,name,email,email_verified,username,display_username,account_status,is_super_admin,created_at,updated_at)
VALUES ('fleeca-lab-system','Fleeca Lab','fleeca-lab@internal.invalid',true,'fleeca-lab','Fleeca Lab','aprobada',true,now(),now())
ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,account_status='aprobada',is_super_admin=true,updated_at=now();

-- Sincronizar el historial de Drizzle con las migraciones ejecutadas.
-- Hash SHA-256 del contenido original exacto de cada archivo.
INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
SELECT v.hash, v.created_at
FROM (VALUES
  ('832c5ffc8dc169295d5e5505aa0075ac9c16969830073e72caadf1b508a1a657', 1797919503673::bigint),
  ('a2ead58eb11c74b253a3182036d751e3c4c494f7cc1d8c874a0282ddecd121ed', 1798437300000::bigint),
  ('231fcb3d0ad9c30a8a46696f2ce1330ee5df5208de5eca864300a54bc98fb090', 1798450800000::bigint),
  ('285aa68b2989fb4da71cdb4cb958b897454675b7251bde8041a7f3361861e132', 1798498584424::bigint),
  ('00b6f962ce0caec7aec1221e511fd67a7125e603d8f6f2ac257ec9f5b927781f', 1798500000000::bigint),
  ('7a75999fe12df9a25773c455a5d66e5d520eef156327f15e088868dafcedb9db', 1798503600000::bigint),
  ('56b129bd9155a8178d8517be814d5c6268e47330311df0e5dbb061da48d08855', 1798803600000::bigint),
  ('fe7e138c253dc23d3515a3288a32ffa9dcf95e639f11257adaaf0d42935377b1', 1798807200000::bigint)
) AS v(hash, created_at)
WHERE NOT EXISTS (
  SELECT 1 FROM drizzle.__drizzle_migrations m
  WHERE m.hash = v.hash OR m.created_at = v.created_at
);

COMMIT;
