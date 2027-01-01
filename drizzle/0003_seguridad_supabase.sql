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
