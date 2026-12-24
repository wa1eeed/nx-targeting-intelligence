-- Wave 2: per-campaign scheduling overrides (inherit global by default).
ALTER TABLE "Campaign" ADD COLUMN "schedulingOverrides" JSONB NOT NULL DEFAULT '{}';

-- Preserve existing per-campaign values that differ from the old defaults
-- (20/day, 09:00-17:00) as explicit custom overrides, so no campaign's
-- effective limit/window changes silently. Values equal to the old defaults
-- become "inherit global" (global defaults are the same 20 / 09:00-17:00).
UPDATE "Campaign"
SET "schedulingOverrides" =
  (CASE WHEN "dailyEmailLimit" <> 20
        THEN jsonb_build_object('campaignDailyLimit', "dailyEmailLimit")
        ELSE '{}'::jsonb END)
  ||
  (CASE WHEN "sendWindowStart" <> '09:00'
        THEN jsonb_build_object('windowStart', "sendWindowStart")
        ELSE '{}'::jsonb END)
  ||
  (CASE WHEN "sendWindowEnd" <> '17:00'
        THEN jsonb_build_object('windowEnd', "sendWindowEnd")
        ELSE '{}'::jsonb END);
