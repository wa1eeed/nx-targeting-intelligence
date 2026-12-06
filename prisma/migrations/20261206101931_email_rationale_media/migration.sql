-- AlterTable
ALTER TABLE "EmailMessage" ADD COLUMN     "companyAnalysis" TEXT,
ADD COLUMN     "formatRationale" TEXT,
ADD COLUMN     "languageReason" TEXT,
ADD COLUMN     "media" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "targetingAdvice" TEXT;
