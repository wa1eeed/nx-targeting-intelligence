-- CreateTable
CREATE TABLE "JourneyAction" (
    "id" TEXT NOT NULL,
    "opportunityId" TEXT NOT NULL,
    "campaignId" TEXT,
    "stepId" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "triggeredBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JourneyAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JourneyAction_status_dueAt_idx" ON "JourneyAction"("status", "dueAt");

-- CreateIndex
CREATE INDEX "JourneyAction_opportunityId_idx" ON "JourneyAction"("opportunityId");
