-- Adjuntos privados asociados a solicitudes de ingreso a divisiones.
CREATE TABLE IF NOT EXISTS division_application_files (
  application_id uuid NOT NULL REFERENCES division_applications(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  PRIMARY KEY (application_id, file_id)
);
CREATE INDEX IF NOT EXISTS division_application_files_file_idx ON division_application_files(file_id);
