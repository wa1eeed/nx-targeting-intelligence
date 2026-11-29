-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('Draft', 'Active', 'Paused', 'Archived');

-- CreateEnum
CREATE TYPE "CampaignMode" AS ENUM ('ResearchOnly', 'ManualApproval', 'RestrictedAutoSend');

-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('Low', 'Medium', 'High', 'Urgent');

-- CreateEnum
CREATE TYPE "FitRating" AS ENUM ('Unknown', 'Low', 'Medium', 'High');

-- CreateEnum
CREATE TYPE "OpportunityStatus" AS ENUM ('New', 'Qualified', 'Contacted', 'Replied', 'Won', 'Lost', 'OnHold');

-- CreateEnum
CREATE TYPE "TaskType" AS ENUM ('Research', 'Marketing', 'Followup', 'Enrichment', 'Custom');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('Pending', 'Running', 'Completed', 'Failed', 'Cancelled');

-- CreateEnum
CREATE TYPE "EmailDirection" AS ENUM ('Outbound', 'Inbound');

-- CreateEnum
CREATE TYPE "EmailStatus" AS ENUM ('Draft', 'Approved', 'Queued', 'Sent', 'Delivered', 'Opened', 'Clicked', 'Bounced', 'Complained', 'Failed', 'Received');

-- CreateEnum
CREATE TYPE "ChannelEligibility" AS ENUM ('Unknown', 'Eligible', 'Ineligible', 'Unsubscribed');

-- CreateEnum
CREATE TYPE "OperationSource" AS ENUM ('mcp', 'ui', 'system');

-- CreateEnum
CREATE TYPE "OperationStatus" AS ENUM ('ok', 'error');

-- CreateTable
CREATE TABLE "Setting" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "companyProfile" JSONB NOT NULL DEFAULT '{}',
    "products" JSONB NOT NULL DEFAULT '[]',
    "pricing" JSONB NOT NULL DEFAULT '[]',
    "idealCustomers" JSONB NOT NULL DEFAULT '[]',
    "claudeGeneralInstructions" TEXT NOT NULL DEFAULT '',
    "researchPolicy" TEXT NOT NULL DEFAULT '',
    "marketingPolicy" TEXT NOT NULL DEFAULT '',
    "followupPolicy" TEXT NOT NULL DEFAULT '',
    "learnings" JSONB NOT NULL DEFAULT '[]',
    "operationLimits" JSONB NOT NULL DEFAULT '{}',
    "mcpSettings" JSONB NOT NULL DEFAULT '{}',
    "resendSettings" JSONB NOT NULL DEFAULT '{}',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Campaign" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "objective" TEXT NOT NULL DEFAULT '',
    "product" TEXT NOT NULL DEFAULT '',
    "targetDescription" TEXT NOT NULL DEFAULT '',
    "geoMarket" TEXT NOT NULL DEFAULT '',
    "targetingCriteria" TEXT NOT NULL DEFAULT '',
    "needSignals" TEXT NOT NULL DEFAULT '',
    "exclusionCriteria" TEXT NOT NULL DEFAULT '',
    "preferredSources" TEXT NOT NULL DEFAULT '',
    "minQualification" INTEGER NOT NULL DEFAULT 50,
    "companiesPerRun" INTEGER NOT NULL DEFAULT 10,
    "extraInstructions" TEXT NOT NULL DEFAULT '',
    "priority" "Priority" NOT NULL DEFAULT 'Medium',
    "status" "CampaignStatus" NOT NULL DEFAULT 'Draft',
    "mode" "CampaignMode" NOT NULL DEFAULT 'ManualApproval',
    "dailyEmailLimit" INTEGER NOT NULL DEFAULT 20,
    "sendWindowStart" TEXT NOT NULL DEFAULT '09:00',
    "sendWindowEnd" TEXT NOT NULL DEFAULT '17:00',
    "followupEnabled" BOOLEAN NOT NULL DEFAULT true,
    "sendingPaused" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Company" (
    "id" TEXT NOT NULL,
    "nameAr" TEXT,
    "nameEn" TEXT NOT NULL,
    "sector" TEXT,
    "activity" TEXT,
    "description" TEXT,
    "companySize" TEXT,
    "commercialReg" TEXT,
    "country" TEXT,
    "region" TEXT,
    "city" TEXT,
    "address" TEXT,
    "website" TEXT,
    "domain" TEXT,
    "email" TEXT,
    "salesEmail" TEXT,
    "procurementEmail" TEXT,
    "adminEmail" TEXT,
    "phone" TEXT,
    "mobile" TEXT,
    "whatsapp" TEXT,
    "whatsappLink" TEXT,
    "socialLinks" JSONB NOT NULL DEFAULT '{}',
    "contactFormUrl" TEXT,
    "supplierRegUrl" TEXT,
    "discoverySource" TEXT,
    "discoveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claudeAnalysis" TEXT,
    "fitScore" INTEGER NOT NULL DEFAULT 0,
    "fitRating" "FitRating" NOT NULL DEFAULT 'Unknown',
    "dataSources" JSONB NOT NULL DEFAULT '[]',
    "dataCompleteness" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contact" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT,
    "department" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "mobile" TEXT,
    "whatsapp" TEXT,
    "profileUrl" TEXT,
    "source" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "emailEligibility" "ChannelEligibility" NOT NULL DEFAULT 'Unknown',
    "whatsappEligibility" "ChannelEligibility" NOT NULL DEFAULT 'Unknown',
    "phoneEligibility" "ChannelEligibility" NOT NULL DEFAULT 'Unknown',
    "smsEligibility" "ChannelEligibility" NOT NULL DEFAULT 'Unknown',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Opportunity" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "campaignId" TEXT,
    "need" TEXT NOT NULL,
    "targetingReason" TEXT,
    "evidence" JSONB NOT NULL DEFAULT '[]',
    "qualificationScore" INTEGER NOT NULL DEFAULT 0,
    "confidence" INTEGER NOT NULL DEFAULT 0,
    "product" TEXT,
    "outreachStrategy" TEXT,
    "estimatedValue" DOUBLE PRECISION,
    "currency" TEXT DEFAULT 'SAR',
    "status" "OpportunityStatus" NOT NULL DEFAULT 'New',
    "priority" "Priority" NOT NULL DEFAULT 'Medium',
    "nextAction" TEXT,
    "followupAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Opportunity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailMessage" (
    "id" TEXT NOT NULL,
    "direction" "EmailDirection" NOT NULL DEFAULT 'Outbound',
    "companyId" TEXT,
    "contactId" TEXT,
    "opportunityId" TEXT,
    "campaignId" TEXT,
    "toEmail" TEXT NOT NULL,
    "fromEmail" TEXT,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "language" TEXT NOT NULL DEFAULT 'ar',
    "targetingReason" TEXT,
    "status" "EmailStatus" NOT NULL DEFAULT 'Draft',
    "providerMessageId" TEXT,
    "idempotencyKey" TEXT,
    "approvedAt" TIMESTAMP(3),
    "approvedBy" TEXT,
    "sentAt" TIMESTAMP(3),
    "deliveryEvents" JSONB NOT NULL DEFAULT '[]',
    "inReplyToId" TEXT,
    "receivedAt" TIMESTAMP(3),
    "raw" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Suppression" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Suppression_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL,
    "type" "TaskType" NOT NULL DEFAULT 'Research',
    "instructions" TEXT NOT NULL,
    "status" "TaskStatus" NOT NULL DEFAULT 'Pending',
    "priority" "Priority" NOT NULL DEFAULT 'Medium',
    "campaignId" TEXT,
    "claimToken" TEXT,
    "claimedAt" TIMESTAMP(3),
    "claimExpiresAt" TIMESTAMP(3),
    "result" JSONB,
    "error" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdBy" "OperationSource" NOT NULL DEFAULT 'ui',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OperationLog" (
    "id" TEXT NOT NULL,
    "tool" TEXT NOT NULL,
    "source" "OperationSource" NOT NULL DEFAULT 'mcp',
    "status" "OperationStatus" NOT NULL DEFAULT 'ok',
    "summary" TEXT NOT NULL,
    "detail" JSONB,
    "taskId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OperationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Briefing" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "highlights" JSONB NOT NULL DEFAULT '[]',
    "period" TEXT,
    "createdBy" "OperationSource" NOT NULL DEFAULT 'mcp',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Briefing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_CampaignCompanies" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

-- CreateIndex
CREATE INDEX "Campaign_status_idx" ON "Campaign"("status");

-- CreateIndex
CREATE INDEX "Campaign_priority_idx" ON "Campaign"("priority");

-- CreateIndex
CREATE UNIQUE INDEX "Company_domain_key" ON "Company"("domain");

-- CreateIndex
CREATE INDEX "Company_fitRating_idx" ON "Company"("fitRating");

-- CreateIndex
CREATE INDEX "Company_country_idx" ON "Company"("country");

-- CreateIndex
CREATE INDEX "Company_sector_idx" ON "Company"("sector");

-- CreateIndex
CREATE INDEX "Contact_companyId_idx" ON "Contact"("companyId");

-- CreateIndex
CREATE INDEX "Opportunity_companyId_idx" ON "Opportunity"("companyId");

-- CreateIndex
CREATE INDEX "Opportunity_campaignId_idx" ON "Opportunity"("campaignId");

-- CreateIndex
CREATE INDEX "Opportunity_status_idx" ON "Opportunity"("status");

-- CreateIndex
CREATE INDEX "Opportunity_priority_idx" ON "Opportunity"("priority");

-- CreateIndex
CREATE INDEX "Opportunity_followupAt_idx" ON "Opportunity"("followupAt");

-- CreateIndex
CREATE UNIQUE INDEX "EmailMessage_providerMessageId_key" ON "EmailMessage"("providerMessageId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailMessage_idempotencyKey_key" ON "EmailMessage"("idempotencyKey");

-- CreateIndex
CREATE INDEX "EmailMessage_direction_idx" ON "EmailMessage"("direction");

-- CreateIndex
CREATE INDEX "EmailMessage_status_idx" ON "EmailMessage"("status");

-- CreateIndex
CREATE INDEX "EmailMessage_companyId_idx" ON "EmailMessage"("companyId");

-- CreateIndex
CREATE INDEX "EmailMessage_toEmail_idx" ON "EmailMessage"("toEmail");

-- CreateIndex
CREATE UNIQUE INDEX "Suppression_email_key" ON "Suppression"("email");

-- CreateIndex
CREATE INDEX "Task_status_idx" ON "Task"("status");

-- CreateIndex
CREATE INDEX "Task_priority_idx" ON "Task"("priority");

-- CreateIndex
CREATE INDEX "OperationLog_createdAt_idx" ON "OperationLog"("createdAt");

-- CreateIndex
CREATE INDEX "OperationLog_tool_idx" ON "OperationLog"("tool");

-- CreateIndex
CREATE INDEX "Briefing_createdAt_idx" ON "Briefing"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "_CampaignCompanies_AB_unique" ON "_CampaignCompanies"("A", "B");

-- CreateIndex
CREATE INDEX "_CampaignCompanies_B_index" ON "_CampaignCompanies"("B");

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Opportunity" ADD CONSTRAINT "Opportunity_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Opportunity" ADD CONSTRAINT "Opportunity_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailMessage" ADD CONSTRAINT "EmailMessage_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailMessage" ADD CONSTRAINT "EmailMessage_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailMessage" ADD CONSTRAINT "EmailMessage_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailMessage" ADD CONSTRAINT "EmailMessage_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailMessage" ADD CONSTRAINT "EmailMessage_inReplyToId_fkey" FOREIGN KEY ("inReplyToId") REFERENCES "EmailMessage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperationLog" ADD CONSTRAINT "OperationLog_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CampaignCompanies" ADD CONSTRAINT "_CampaignCompanies_A_fkey" FOREIGN KEY ("A") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CampaignCompanies" ADD CONSTRAINT "_CampaignCompanies_B_fkey" FOREIGN KEY ("B") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
