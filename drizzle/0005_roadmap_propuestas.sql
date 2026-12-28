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
