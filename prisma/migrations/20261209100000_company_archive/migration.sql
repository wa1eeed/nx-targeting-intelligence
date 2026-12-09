-- Manual archive lifecycle for companies
ALTER TABLE "Company" ADD COLUMN "archived" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Company" ADD COLUMN "archivedReason" TEXT;

-- CreateIndex
CREATE INDEX "Company_archived_idx" ON "Company"("archived");
