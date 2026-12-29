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
