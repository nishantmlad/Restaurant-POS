-- AlterTable
ALTER TABLE "restaurants"
ADD COLUMN "cashPaymentEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "upiPaymentEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "cardPaymentEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "otherPaymentEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "codPaymentEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "dineInEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "takeawayEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "deliveryEnabled" BOOLEAN NOT NULL DEFAULT true;
