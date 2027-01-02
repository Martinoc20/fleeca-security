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
