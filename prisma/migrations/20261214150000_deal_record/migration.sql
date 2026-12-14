-- Won-deal record on the opportunity (money in integer halalas).
ALTER TABLE "Opportunity" ADD COLUMN "dealValue" INTEGER;
ALTER TABLE "Opportunity" ADD COLUMN "dealCurrency" TEXT DEFAULT 'SAR';
ALTER TABLE "Opportunity" ADD COLUMN "dealContractType" TEXT;
ALTER TABLE "Opportunity" ADD COLUMN "dealProduct" TEXT;
ALTER TABLE "Opportunity" ADD COLUMN "dealClosedAt" TIMESTAMP(3);
