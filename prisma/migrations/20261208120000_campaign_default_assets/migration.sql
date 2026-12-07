-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "defaultMedia" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "Campaign" ADD COLUMN     "defaultAttachments" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "EmailMessage" ADD COLUMN     "inheritCampaignAssets" BOOLEAN NOT NULL DEFAULT true;
