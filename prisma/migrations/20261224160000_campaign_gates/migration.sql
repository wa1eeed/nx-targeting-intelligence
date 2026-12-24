-- Campaign gates: explicit content-generated flag + recorded send-hold reason.
ALTER TABLE "EmailMessage" ADD COLUMN "contentGenerated" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "EmailMessage" ADD COLUMN "sendHoldReason" TEXT;

-- Backfill: existing template placeholder drafts (and empty bodies) are NOT
-- generated content. Markers mirror PLACEHOLDER_MARKERS in
-- src/lib/services/campaign-gates.ts; this text match runs once, here.
UPDATE "EmailMessage"
SET "contentGenerated" = false
WHERE "direction" = 'Outbound'
  AND "status" IN ('Draft', 'Approved', 'Queued')
  AND (
    btrim("body") = ''
    OR "body" ILIKE '%لا تُرسل بهذا النص%'
    OR "body" ILIKE '%لا ترسل بهذا النص%'
    OR "body" ILIKE '%لا تُرسل كما هي%'
    OR "body" ILIKE '%يجب أن يعيد Claude كتابة%'
    OR "body" ILIKE '%يجب إعادة كتابة هذه الرسالة%'
    OR "body" ILIKE '%أعد كتابة هذه الرسالة قبل الإرسال%'
    OR "body" ILIKE '%مسودة مؤقتة — بانتظار التوليد%'
    OR "body" ILIKE '%محتوى غير مولّد%'
    OR "body" ILIKE '%content not generated%'
    OR "body" ILIKE '%placeholder — rewrite before sending%'
    OR "body" ILIKE '%do not send as-is%'
  );

-- A placeholder that was somehow approved returns to Draft: approval of
-- ungenerated content is void under the send gate.
UPDATE "EmailMessage"
SET "status" = 'Draft', "approvedAt" = NULL, "approvedBy" = NULL,
    "sendHoldReason" = 'content_not_generated'
WHERE "contentGenerated" = false AND "status" = 'Approved';
