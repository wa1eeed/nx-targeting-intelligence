-- Normalize whitespace on classification fields so filters don't duplicate
-- values like "الرياض" and "الرياض " or " تقنية".
UPDATE "Company" SET
  "sector"  = NULLIF(btrim("sector"), ''),
  "city"    = NULLIF(btrim("city"), ''),
  "region"  = NULLIF(btrim("region"), ''),
  "country" = NULLIF(btrim("country"), '')
WHERE "sector" IS DISTINCT FROM NULLIF(btrim("sector"), '')
   OR "city"    IS DISTINCT FROM NULLIF(btrim("city"), '')
   OR "region"  IS DISTINCT FROM NULLIF(btrim("region"), '')
   OR "country" IS DISTINCT FROM NULLIF(btrim("country"), '');
