-- TikTok connection + tokens
ALTER TABLE "Setting" ADD COLUMN "tiktokSettings" JSONB NOT NULL DEFAULT '{}';
