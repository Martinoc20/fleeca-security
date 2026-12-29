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
