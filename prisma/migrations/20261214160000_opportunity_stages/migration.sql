-- Add Meeting and Quote stages between Replied and Won.
ALTER TYPE "OpportunityStatus" ADD VALUE IF NOT EXISTS 'Meeting' AFTER 'Replied';
ALTER TYPE "OpportunityStatus" ADD VALUE IF NOT EXISTS 'Quote' AFTER 'Meeting';
