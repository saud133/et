-- CreateEnum
CREATE TYPE "EmployeeOfferSourceType" AS ENUM ('website', 'x_twitter', 'instagram', 'offers_page', 'hospital', 'gym', 'school');

-- CreateTable
CREATE TABLE "EmployeeOfferSource" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "sourceType" "EmployeeOfferSourceType" NOT NULL,
    "defaultCategory" "EmployeeOfferCategory" NOT NULL DEFAULT 'other',
    "city" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastScannedAt" TIMESTAMP(3),
    "lastScanStatus" TEXT,
    "lastScanError" TEXT,
    "lastFoundCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeOfferSource_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "EmployeeOfferDailyScan" ADD COLUMN "resultJson" JSONB;
ALTER TABLE "EmployeeOfferDailyScan" ADD COLUMN "triggerMode" TEXT;

-- CreateIndex
CREATE INDEX "EmployeeOfferSource_organizationId_enabled_idx" ON "EmployeeOfferSource"("organizationId", "enabled");

-- AddForeignKey
ALTER TABLE "EmployeeOfferSource" ADD CONSTRAINT "EmployeeOfferSource_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
