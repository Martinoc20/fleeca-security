-- 0014: normaliza la jerarquía IFA para bases que ejecutaron una versión previa de 0013.
DO $$
DECLARE ifa_id uuid;
BEGIN
  SELECT id INTO ifa_id FROM divisions WHERE code='IFA' LIMIT 1;
  IF ifa_id IS NOT NULL THEN
    UPDATE division_ranks SET position=position+100
      WHERE division_id=ifa_id AND name IN ('FJT','FT','SFT','MFT');
    UPDATE division_ranks SET position=CASE name
      WHEN 'MFT' THEN 1 WHEN 'SFT' THEN 2 WHEN 'FT' THEN 3 WHEN 'FJT' THEN 4
      ELSE position END
      WHERE division_id=ifa_id AND name IN ('FJT','FT','SFT','MFT');
    UPDATE division_ranks SET permissions=(
      SELECT COALESCE(jsonb_agg(DISTINCT p.value),'[]'::jsonb)
      FROM jsonb_array_elements_text(division_ranks.permissions || '["academy.manage"]'::jsonb) AS p(value)
    ) WHERE division_id=ifa_id AND name IN ('SFT','MFT');
  END IF;
END $$;
