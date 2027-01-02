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
