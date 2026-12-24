-- Journey sequencing/holds (2026-12-24): hold due date + delivery timestamps.
ALTER TABLE "EmailMessage" ADD COLUMN "holdUntil" TIMESTAMP(3);
ALTER TABLE "EmailMessage" ADD COLUMN "openedAt" TIMESTAMP(3);
ALTER TABLE "EmailMessage" ADD COLUMN "clickedAt" TIMESTAMP(3);
ALTER TABLE "EmailMessage" ADD COLUMN "bouncedAt" TIMESTAMP(3);
ALTER TABLE "JourneyAction" ADD COLUMN "holdReason" TEXT;
CREATE INDEX "EmailMessage_opportunityId_journeyStepId_idx" ON "EmailMessage"("opportunityId", "journeyStepId");

-- Backfill: existing closing drafts (آخر متابعة) that are still Draft are held
-- programmatically until a human releases them after the follow-up is sent.
UPDATE "EmailMessage" SET "sendHoldReason" = 'closing_held'
WHERE "direction" = 'Outbound' AND "status" = 'Draft'
  AND "journeyStepId" IS NOT NULL AND "subject" LIKE '%آخر متابعة%';

-- Partial unique guards, only created when existing data has no duplicates
-- (safe on production: never fails the deploy because of legacy duplicates).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "EmailMessage"
    WHERE "opportunityId" IS NOT NULL AND "journeyStepId" IS NOT NULL
    GROUP BY "opportunityId", "journeyStepId" HAVING COUNT(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS "EmailMessage_opp_step_unique"
      ON "EmailMessage"("opportunityId", "journeyStepId")
      WHERE "opportunityId" IS NOT NULL AND "journeyStepId" IS NOT NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM "JourneyAction" WHERE "status" = 'pending'
    GROUP BY "opportunityId", "stepId" HAVING COUNT(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS "JourneyAction_pending_opp_step_unique"
      ON "JourneyAction"("opportunityId", "stepId") WHERE "status" = 'pending';
  END IF;
END $$;
