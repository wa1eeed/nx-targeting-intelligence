-- Canonical sector/city taxonomy: preserve original raw source values.
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "sectorRaw" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "cityRaw" TEXT;
