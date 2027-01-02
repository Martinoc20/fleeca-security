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
