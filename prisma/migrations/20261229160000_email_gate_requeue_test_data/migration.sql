-- 2026-12-29 corrections backend: pre-send email gate, structural-failure
-- requeue, test-data flag. ADDITIVE ONLY: new columns with defaults, one
-- index per new filter, and a conservative name-based test backfill.
-- Nothing is deleted, renamed, or retyped; existing rows keep working.

-- Company: test-data flag (opportunities/messages inherit via company).
ALTER TABLE "Company" ADD COLUMN "isTest" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Company" ADD COLUMN "isTestReason" TEXT;
ALTER TABLE "Company" ADD COLUMN "isTestMarkedAt" TIMESTAMP(3);
CREATE INDEX "Company_isTest_idx" ON "Company"("isTest");

-- EmailMessage: provider-failure classification + requeue audit.
ALTER TABLE "EmailMessage" ADD COLUMN "failureKind" TEXT;
ALTER TABLE "EmailMessage" ADD COLUMN "failureCode" TEXT;
ALTER TABLE "EmailMessage" ADD COLUMN "failureAt" TIMESTAMP(3);
ALTER TABLE "EmailMessage" ADD COLUMN "originalFailure" TEXT;
ALTER TABLE "EmailMessage" ADD COLUMN "requeueCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "EmailMessage" ADD COLUMN "requeuedAt" TIMESTAMP(3);
CREATE INDEX "EmailMessage_status_failureKind_idx" ON "EmailMessage"("status", "failureKind");

-- Suppression: optional whole-domain block.
ALTER TABLE "Suppression" ADD COLUMN "domain" TEXT;
CREATE INDEX "Suppression_domain_idx" ON "Suppression"("domain");

-- Conservative test-data backfill (documented, reversible via the manual
-- flag service): only a company whose NAME explicitly says اختبار or the
-- standalone word test/testing is tagged. Owner-email based tagging runs
-- in the service layer (tagKnownTestData), where the owner's known
-- addresses come from settings/env — never hardcoded in a migration.
UPDATE "Company"
SET "isTest" = true,
    "isTestReason" = 'auto:name_test',
    "isTestMarkedAt" = NOW()
WHERE "isTest" = false
  AND (
    COALESCE("nameAr", '') LIKE '%اختبار%'
    OR COALESCE("nameEn", '') ~* '(^|[^a-z])(test|testing)([^a-z]|$)'
    OR COALESCE("nameAr", '') ~* '(^|[^a-z])(test|testing)([^a-z]|$)'
  );

-- Backfill failure classification for already-failed mail whose recorded
-- provider error is unambiguously structural (e.g. the 2026-12-29 batch:
-- Resend said the sending domain was not verified). The service-layer
-- classifier re-checks every row before requeue; this only pre-labels the
-- clear cases so the requeue list is correct immediately after deploy.
-- deliveryEvents is a JSON array; the last send_failed error is matched
-- textually on the serialized JSON, case-insensitively.
UPDATE "EmailMessage"
SET "failureKind" = 'structural',
    "failureCode" = 'domain_not_verified',
    "failureAt" = COALESCE("failureAt", "updatedAt")
WHERE "status" = 'Failed'
  AND "direction" = 'Outbound'
  AND "failureKind" IS NULL
  AND "deliveryEvents"::text ~* 'domain is not verified|domain.*not verified|verify your domain';

UPDATE "EmailMessage"
SET "failureKind" = 'structural',
    "failureCode" = 'invalid_api_key',
    "failureAt" = COALESCE("failureAt", "updatedAt")
WHERE "status" = 'Failed'
  AND "direction" = 'Outbound'
  AND "failureKind" IS NULL
  AND "deliveryEvents"::text ~* 'invalid api key|api key.*invalid|unauthorized|authentication.*failed';
