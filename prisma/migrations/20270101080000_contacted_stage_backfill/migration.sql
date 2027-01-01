-- Stage backfill (owner analysis 2027-01-01): «تم التواصل» never advanced
-- on send, so hundreds of dispatched mails sat behind Qualified/New and
-- the funnel + reply-rate denominator were wrong. Advance only
-- pre-contacted stages that have a dispatched outbound mail (sentAt set,
-- bounced/complained included — it did go out). Later stages and
-- OnHold/Won/Lost never regress. Idempotent: re-running changes nothing.
UPDATE "Opportunity" o
SET "status" = 'Contacted'
WHERE o."status" IN ('New', 'Qualified')
  AND EXISTS (
    SELECT 1 FROM "EmailMessage" e
    WHERE e."opportunityId" = o."id"
      AND e."direction" = 'Outbound'
      AND e."sentAt" IS NOT NULL
  );
