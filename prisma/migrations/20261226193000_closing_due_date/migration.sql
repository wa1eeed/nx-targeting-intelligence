-- Closing due date (owner 2026-12-26): pre-written closing drafts were
-- marked closing_held by the 2026-12-24 backfill with no holdUntil, so the
-- queue could not show when they fall due. Stamp due = latest prior sent
-- message for the same opportunity + 7 days (the no_reply delay). Closings
-- whose follow-up has not sent yet keep NULL and display the rule instead.
-- Display/scheduling only: nothing is approved or sent by this migration;
-- a due closing still needs owner approval.
UPDATE "EmailMessage" c
SET "holdUntil" = p."sentAt" + INTERVAL '7 days'
FROM (
  SELECT "opportunityId", MAX("sentAt") AS "sentAt"
  FROM "EmailMessage"
  WHERE "direction" = 'Outbound' AND "sentAt" IS NOT NULL
    AND "status" IN ('Sent','Delivered','Opened','Clicked')
  GROUP BY "opportunityId"
) p
WHERE c."sendHoldReason" = 'closing_held'
  AND c."holdUntil" IS NULL
  AND c."status" IN ('Draft','Approved')
  AND c."opportunityId" = p."opportunityId";
