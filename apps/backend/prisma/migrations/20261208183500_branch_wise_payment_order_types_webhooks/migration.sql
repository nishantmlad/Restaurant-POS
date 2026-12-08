-- AlterTable: add branch-wise payment method, UPI, and order type columns to branches
ALTER TABLE "branches"
ADD COLUMN "upiVpa" TEXT,
ADD COLUMN "upiPayeeName" TEXT,
ADD COLUMN "cashPaymentEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "upiPaymentEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "cardPaymentEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "otherPaymentEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "codPaymentEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "dineInEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "takeawayEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "deliveryEnabled" BOOLEAN NOT NULL DEFAULT true;

-- Backfill each branch from its parent restaurant
UPDATE "branches" b
SET
  "upiVpa" = r."upiVpa",
  "upiPayeeName" = r."upiPayeeName",
  "cashPaymentEnabled" = r."cashPaymentEnabled",
  "upiPaymentEnabled" = r."upiPaymentEnabled",
  "cardPaymentEnabled" = r."cardPaymentEnabled",
  "otherPaymentEnabled" = r."otherPaymentEnabled",
  "codPaymentEnabled" = r."codPaymentEnabled",
  "dineInEnabled" = r."dineInEnabled",
  "takeawayEnabled" = r."takeawayEnabled",
  "deliveryEnabled" = r."deliveryEnabled"
FROM "restaurants" r
WHERE b."restaurantId" = r."id";

-- Drop restaurant-level columns now moved to branches
ALTER TABLE "restaurants"
DROP COLUMN "upiVpa",
DROP COLUMN "upiPayeeName",
DROP COLUMN "cashPaymentEnabled",
DROP COLUMN "upiPaymentEnabled",
DROP COLUMN "cardPaymentEnabled",
DROP COLUMN "otherPaymentEnabled",
DROP COLUMN "codPaymentEnabled",
DROP COLUMN "dineInEnabled",
DROP COLUMN "takeawayEnabled",
DROP COLUMN "deliveryEnabled";

-- AlterTable: optional branchId on webhook_endpoints
ALTER TABLE "webhook_endpoints" ADD COLUMN "branchId" TEXT;
CREATE INDEX "webhook_endpoints_branchId_idx" ON "webhook_endpoints"("branchId");
ALTER TABLE "webhook_endpoints" ADD CONSTRAINT "webhook_endpoints_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
