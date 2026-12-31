-- Canonical sector/city taxonomy: preserve original raw source values.
ALTER TABLE "Company" ADD COLUMN "sectorRaw" TEXT;
ALTER TABLE "Company" ADD COLUMN "cityRaw" TEXT;
