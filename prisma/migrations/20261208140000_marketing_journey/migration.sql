-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "journey" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "EmailMessage" ADD COLUMN     "journeyStepId" TEXT;

-- AlterTable
ALTER TABLE "Opportunity" ADD COLUMN     "journeyStatus" TEXT NOT NULL DEFAULT 'active';
