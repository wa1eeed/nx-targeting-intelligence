-- Manual outreach stop (per-opportunity and company-wide).
ALTER TABLE "Opportunity" ADD COLUMN "outreachStoppedAt" TIMESTAMP(3);
ALTER TABLE "Opportunity" ADD COLUMN "outreachStoppedReason" TEXT;
ALTER TABLE "Opportunity" ADD COLUMN "outreachStoppedBy" TEXT;
ALTER TABLE "Company" ADD COLUMN "outreachStoppedAt" TIMESTAMP(3);
ALTER TABLE "Company" ADD COLUMN "outreachStoppedReason" TEXT;
ALTER TABLE "Company" ADD COLUMN "outreachStoppedBy" TEXT;
