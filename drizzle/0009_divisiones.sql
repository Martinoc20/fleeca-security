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
