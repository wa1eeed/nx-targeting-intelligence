-- Layered writing guidelines Claude reads before drafting.
ALTER TABLE "Setting" ADD COLUMN "writingGuidelines" JSONB NOT NULL DEFAULT '{}';
