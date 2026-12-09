-- AlterTable
ALTER TABLE "branches"
ADD COLUMN "googleMapsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "googleMapsApiKey" TEXT,
ADD COLUMN "googleMapsRegion" TEXT;
