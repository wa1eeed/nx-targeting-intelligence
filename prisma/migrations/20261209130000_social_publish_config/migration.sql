-- Captured publish options for scheduled auto-publish
ALTER TABLE "SocialPost" ADD COLUMN "publishConfig" JSONB NOT NULL DEFAULT '{}';
