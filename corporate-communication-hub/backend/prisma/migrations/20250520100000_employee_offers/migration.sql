-- CreateEnum
CREATE TYPE "EmployeeOfferCategory" AS ENUM ('hospital', 'gym', 'school', 'service', 'restaurant', 'tourism', 'retail', 'training', 'other');
CREATE TYPE "EmployeeOfferNegotiationPriority" AS ENUM ('low', 'medium', 'high');
CREATE TYPE "EmployeeOfferLeadStatus" AS ENUM ('new', 'contacted', 'negotiating', 'approved', 'rejected', 'expired', 'archived');
CREATE TYPE "EmployeeOfferContactMethod" AS ENUM ('phone', 'email', 'whatsapp', 'visit', 'other');
CREATE TYPE "EmployeeOfferScanStatus" AS ENUM ('running', 'completed', 'failed');
CREATE TYPE "EmployeeOfferScanSourceType" AS ENUM ('manual', 'web_search', 'imported', 'api');
CREATE TYPE "EmployeeOfferReportType" AS ENUM ('daily', 'weekly');

-- CreateTable
CREATE TABLE "EmployeeOfferLead" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "category" "EmployeeOfferCategory" NOT NULL,
    "providerName" TEXT NOT NULL,
    "providerType" TEXT,
    "offerTitle" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "discountPercent" DOUBLE PRECISION,
    "discountText" TEXT,
    "city" TEXT,
    "region" TEXT,
    "contactName" TEXT,
    "contactPhone" TEXT,
    "contactEmail" TEXT,
    "websiteUrl" TEXT,
    "socialUrl" TEXT,
    "sourceUrl" TEXT,
    "sourceName" TEXT,
    "confidenceScore" DOUBLE PRECISION,
    "negotiationPriority" "EmployeeOfferNegotiationPriority" NOT NULL DEFAULT 'medium',
    "status" "EmployeeOfferLeadStatus" NOT NULL DEFAULT 'new',
    "validFrom" TIMESTAMP(3),
    "validUntil" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,

    CONSTRAINT "EmployeeOfferLead_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EmployeeOfferContactLog" (
    "id" TEXT NOT NULL,
    "offerLeadId" TEXT NOT NULL,
    "contactMethod" "EmployeeOfferContactMethod" NOT NULL,
    "contactDate" TIMESTAMP(3) NOT NULL,
    "contactPerson" TEXT,
    "summary" TEXT NOT NULL,
    "nextAction" TEXT,
    "nextActionDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,

    CONSTRAINT "EmployeeOfferContactLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EmployeeOfferDailyScan" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "scanDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "EmployeeOfferScanStatus" NOT NULL DEFAULT 'running',
    "sourceType" "EmployeeOfferScanSourceType" NOT NULL DEFAULT 'manual',
    "totalFound" INTEGER NOT NULL DEFAULT 0,
    "totalSaved" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeOfferDailyScan_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EmployeeOfferReport" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "reportType" "EmployeeOfferReportType" NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "summary" TEXT NOT NULL,
    "generatedJson" JSONB NOT NULL,
    "pdfPath" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,

    CONSTRAINT "EmployeeOfferReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmployeeOfferLead_organizationId_status_idx" ON "EmployeeOfferLead"("organizationId", "status");
CREATE INDEX "EmployeeOfferLead_organizationId_category_idx" ON "EmployeeOfferLead"("organizationId", "category");
CREATE INDEX "EmployeeOfferLead_organizationId_negotiationPriority_idx" ON "EmployeeOfferLead"("organizationId", "negotiationPriority");
CREATE INDEX "EmployeeOfferContactLog_offerLeadId_idx" ON "EmployeeOfferContactLog"("offerLeadId");
CREATE INDEX "EmployeeOfferDailyScan_organizationId_scanDate_idx" ON "EmployeeOfferDailyScan"("organizationId", "scanDate");
CREATE INDEX "EmployeeOfferReport_organizationId_reportType_idx" ON "EmployeeOfferReport"("organizationId", "reportType");

-- AddForeignKey
ALTER TABLE "EmployeeOfferLead" ADD CONSTRAINT "EmployeeOfferLead_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeOfferLead" ADD CONSTRAINT "EmployeeOfferLead_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EmployeeOfferContactLog" ADD CONSTRAINT "EmployeeOfferContactLog_offerLeadId_fkey" FOREIGN KEY ("offerLeadId") REFERENCES "EmployeeOfferLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeOfferContactLog" ADD CONSTRAINT "EmployeeOfferContactLog_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EmployeeOfferDailyScan" ADD CONSTRAINT "EmployeeOfferDailyScan_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeOfferReport" ADD CONSTRAINT "EmployeeOfferReport_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeOfferReport" ADD CONSTRAINT "EmployeeOfferReport_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
