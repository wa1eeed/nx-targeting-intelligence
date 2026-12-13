-- Campaign pause audit: when outreach was paused and by whom.
ALTER TABLE "Campaign" ADD COLUMN "pausedAt" TIMESTAMP(3);
ALTER TABLE "Campaign" ADD COLUMN "pausedBy" TEXT;
