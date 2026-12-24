-- Wave 6 page completion: landing leads + OG image, social failure reason,
-- campaign-scoped briefings. Additive only; no data rewritten.
ALTER TABLE "LandingPage" ADD COLUMN "ogImage" TEXT;
ALTER TABLE "SocialPost" ADD COLUMN "failureReason" TEXT;
ALTER TABLE "Briefing" ADD COLUMN "campaignId" TEXT;
ALTER TABLE "Briefing" ADD CONSTRAINT "Briefing_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Briefing_campaignId_createdAt_idx" ON "Briefing"("campaignId", "createdAt");
CREATE TABLE "LandingLead" (
  "id" TEXT NOT NULL,
  "landingPageId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT,
  "phone" TEXT,
  "message" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LandingLead_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "LandingLead_landingPageId_createdAt_idx" ON "LandingLead"("landingPageId", "createdAt");
ALTER TABLE "LandingLead" ADD CONSTRAINT "LandingLead_landingPageId_fkey"
  FOREIGN KEY ("landingPageId") REFERENCES "LandingPage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
