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
