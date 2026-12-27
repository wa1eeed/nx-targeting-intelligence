-- Exact journey-stop reason (owner 2026-12-27): held closing cards said
-- "stopped because the customer replied OR bounced OR complained OR
-- unsubscribed" — the owner could not tell which. New stops store the exact
-- kind (journey_stopped_replied/_bounced/_complained/_unsubscribed/
-- _suppressed); this backfills legacy generic rows from the opportunity's
-- actual recorded events. Display only: every variant stays held and
-- non-releasable exactly like the generic code. Rows with no recorded event
-- keep the generic code, whose label now honestly says the reason was not
-- recorded.
UPDATE "EmailMessage" c
SET "sendHoldReason" = 'journey_stopped_complained'
WHERE c."sendHoldReason" = 'journey_stopped'
  AND EXISTS (SELECT 1 FROM "EmailMessage" e
              WHERE e."opportunityId" = c."opportunityId"
                AND e."direction" = 'Outbound' AND e."status" = 'Complained');

UPDATE "EmailMessage" c
SET "sendHoldReason" = 'journey_stopped_bounced'
WHERE c."sendHoldReason" = 'journey_stopped'
  AND EXISTS (SELECT 1 FROM "EmailMessage" e
              WHERE e."opportunityId" = c."opportunityId"
                AND e."direction" = 'Outbound' AND e."status" = 'Bounced');

UPDATE "EmailMessage" c
SET "sendHoldReason" = 'journey_stopped_replied'
WHERE c."sendHoldReason" = 'journey_stopped'
  AND EXISTS (SELECT 1 FROM "EmailMessage" e
              WHERE e."opportunityId" = c."opportunityId"
                AND e."direction" = 'Inbound');

UPDATE "EmailMessage" c
SET "sendHoldReason" = CASE
      WHEN s."reason" = 'unsubscribe' THEN 'journey_stopped_unsubscribed'
      WHEN s."reason" = 'email.bounced' THEN 'journey_stopped_bounced'
      WHEN s."reason" = 'email.complained' THEN 'journey_stopped_complained'
      ELSE 'journey_stopped_suppressed' END
FROM "Suppression" s
WHERE c."sendHoldReason" = 'journey_stopped'
  AND s."email" = lower(c."toEmail");
