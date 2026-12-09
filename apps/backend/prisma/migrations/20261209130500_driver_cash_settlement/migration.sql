-- CreateTable
CREATE TABLE "driver_cash_settlements" (
    "id" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "collectedById" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "cashAmount" DECIMAL(10,2) NOT NULL,
    "upiAmount" DECIMAL(10,2) NOT NULL,
    "notes" TEXT,
    "settledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_cash_settlements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "driver_cash_settlements_branchId_date_idx" ON "driver_cash_settlements"("branchId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "driver_cash_settlements_branchId_driverId_date_key" ON "driver_cash_settlements"("branchId", "driverId", "date");

-- AddForeignKey
ALTER TABLE "driver_cash_settlements" ADD CONSTRAINT "driver_cash_settlements_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_cash_settlements" ADD CONSTRAINT "driver_cash_settlements_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_cash_settlements" ADD CONSTRAINT "driver_cash_settlements_collectedById_fkey" FOREIGN KEY ("collectedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
