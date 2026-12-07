-- AlterTable
ALTER TABLE "EmailMessage" ADD COLUMN     "attachments" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "contactEmails" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "Company" ADD COLUMN     "contactPhones" JSONB NOT NULL DEFAULT '[]';
