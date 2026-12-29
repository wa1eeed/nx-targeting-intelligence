-- A/B variant tag on journey messages (2026-12-29). Additive nullable column;
-- no backfill, no change to existing rows or the live campaign.
ALTER TABLE "EmailMessage" ADD COLUMN IF NOT EXISTS "abVariant" TEXT;
