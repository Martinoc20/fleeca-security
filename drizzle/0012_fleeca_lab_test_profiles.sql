-- Perfiles de prueba de Fleeca Lab: una ficha por cada rango.
-- No vincular a cuentas reales ni utilizar en producción.
INSERT INTO employees (full_name, discord_username, rank_id, status, joined_at, created_by_id, created_at, updated_at)
SELECT seed.full_name, seed.discord_username, ranks.id, 'activo', CURRENT_DATE, 'fleeca-lab-system', now(), now()
FROM (VALUES
  ('LAB · Cúpula', 'lab-test-rank-1', 'Cúpula'),
  ('LAB · CEO', 'lab-test-rank-2', 'CEO'),
  ('LAB · Director', 'lab-test-rank-3', 'Director'),
  ('LAB · Sub Director', 'lab-test-rank-4', 'Sub Director'),
  ('LAB · Coordinador', 'lab-test-rank-5', 'Coordinador'),
  ('LAB · Supervisor', 'lab-test-rank-6', 'Supervisor'),
  ('LAB · RRHH', 'lab-test-rank-7', 'RRHH'),
  ('LAB · Oficial III', 'lab-test-rank-8', 'Oficial III'),
  ('LAB · Oficial II', 'lab-test-rank-9', 'Oficial II'),
  ('LAB · Oficial I', 'lab-test-rank-10', 'Oficial I'),
  ('LAB · En Prácticas', 'lab-test-rank-11', 'En Prácticas')
) AS seed(full_name, discord_username, rank_name)
JOIN ranks ON ranks.name = seed.rank_name
ON CONFLICT (discord_username) DO UPDATE
SET full_name = EXCLUDED.full_name, rank_id = EXCLUDED.rank_id, updated_at = now();
