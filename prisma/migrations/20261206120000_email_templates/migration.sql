-- AlterTable
ALTER TABLE "Setting" ADD COLUMN     "emailTemplates" JSONB NOT NULL DEFAULT '[]';
