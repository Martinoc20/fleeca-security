-- Importa las fichas de la tabla "employees" anterior (renombrada a "employees_legacy" en 0000).
-- No borra nada: la tabla anterior queda intacta como respaldo.
--   * Se importan las filas marcadas como aprobadas (o todas, si la tabla no tiene esa columna).
--   * El rango se toma por nombre; si no coincide con la jerarquía oficial, queda "En Prácticas".
--   * Las fichas importadas quedan en estado "Activo".
--   * Las cuentas existentes con el mismo usuario se vinculan a su ficha y quedan aprobadas.
-- Si no existe "employees_legacy", no hace nada.
DO $$
DECLARE
  c_name text;
  c_user text;
  c_rank text;
  c_appr text;
  c_created text;
  imported integer := 0;
  approved_accounts integer := 0;
BEGIN
  IF to_regclass('public.employees_legacy') IS NULL THEN
    RETURN;
  END IF;

  SELECT column_name INTO c_name FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'employees_legacy'
     AND column_name IN ('name', 'nombre', 'full_name', 'nombre_completo') ORDER BY column_name LIMIT 1;
  SELECT column_name INTO c_user FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'employees_legacy'
     AND column_name IN ('username', 'nombre_de_usuario', 'discord_username', 'usuario') ORDER BY column_name LIMIT 1;
  SELECT column_name INTO c_rank FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'employees_legacy'
     AND column_name IN ('rank', 'rango') LIMIT 1;
  SELECT column_name INTO c_appr FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'employees_legacy'
     AND column_name IN ('approved', 'aprobado') AND data_type = 'boolean' LIMIT 1;
  SELECT column_name INTO c_created FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'employees_legacy'
     AND column_name IN ('created_at', 'creado_en') LIMIT 1;

  IF c_name IS NULL OR c_user IS NULL THEN
    RAISE NOTICE 'employees_legacy: no se encontraron las columnas de nombre y usuario; no se importa nada.';
    RETURN;
  END IF;

  EXECUTE format(
    'INSERT INTO employees (full_name, discord_username, rank_id, status, joined_at, notes)
     SELECT trim(l.%1$I::text),
            lower(trim(l.%2$I::text)),
            coalesce(%3$s, (SELECT id FROM ranks WHERE name = %4$L)),
            %5$L,
            %6$s,
            %7$L
       FROM employees_legacy l
      WHERE coalesce(trim(l.%2$I::text), %8$L) <> %8$L
        AND coalesce(trim(l.%1$I::text), %8$L) <> %8$L
        AND %9$s
     ON CONFLICT DO NOTHING',
    c_name,
    c_user,
    CASE WHEN c_rank IS NULL THEN 'NULL'
         ELSE format('(SELECT r.id FROM ranks r WHERE lower(r.name) = lower(trim(l.%I::text)))', c_rank) END,
    'En Prácticas',
    'activo',
    CASE WHEN c_created IS NULL THEN 'current_date'
         ELSE format('coalesce(l.%I::date, current_date)', c_created) END,
    'Importado de la base de datos anterior.',
    '',
    CASE WHEN c_appr IS NULL THEN 'true' ELSE format('l.%I IS TRUE', c_appr) END
  );
  GET DIAGNOSTICS imported = ROW_COUNT;

  -- Vincula las cuentas existentes con el mismo usuario (sin duplicar vínculos).
  UPDATE employees e
     SET user_id = u.id
    FROM "user" u
   WHERE e.user_id IS NULL
     AND e.notes = 'Importado de la base de datos anterior.'
     AND lower(u.username) = e.discord_username
     AND NOT EXISTS (SELECT 1 FROM employees x WHERE x.user_id = u.id);

  -- Esas cuentas ya estaban aprobadas en el sistema anterior.
  UPDATE "user" u
     SET account_status = 'aprobada',
         reviewed_at = now(),
         review_note = 'Aprobada en el sistema anterior (importación).'
   WHERE u.account_status = 'pendiente'
     AND EXISTS (SELECT 1 FROM employees e WHERE e.user_id = u.id AND e.notes = 'Importado de la base de datos anterior.');
  GET DIAGNOSTICS approved_accounts = ROW_COUNT;

  IF imported > 0 OR approved_accounts > 0 THEN
    INSERT INTO audit_logs (actor_name, action, entity_type, summary, metadata)
    VALUES (
      'Sistema',
      'migracion.importar',
      'empleado',
      format('Importó %s fichas de la base anterior y aprobó %s cuentas vinculadas', imported, approved_accounts),
      jsonb_build_object('fichas', imported, 'cuentas', approved_accounts)
    );
  END IF;
END $$;
