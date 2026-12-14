-- AlterTable
ALTER TABLE "branches" ADD COLUMN     "qrGeofenceEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "latitude" DECIMAL(10,7),
ADD COLUMN     "longitude" DECIMAL(10,7),
ADD COLUMN     "qrRadiusMeters" INTEGER NOT NULL DEFAULT 100;
