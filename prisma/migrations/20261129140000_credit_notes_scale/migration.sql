-- Credit / layaway notes + scale indexes (SQLite-safe)

-- CreateTable
CREATE TABLE IF NOT EXISTS "CreditNote" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "saleId" TEXT,
    "amount" REAL NOT NULL,
    "amountPaid" REAL NOT NULL DEFAULT 0,
    "dueAt" DATETIME NOT NULL,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CreditNote_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CreditNote_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CreditNote_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "CreditNote_saleId_key" ON "CreditNote"("saleId");
CREATE INDEX IF NOT EXISTS "CreditNote_businessId_status_dueAt_idx" ON "CreditNote"("businessId", "status", "dueAt");
CREATE INDEX IF NOT EXISTS "CreditNote_businessId_dueAt_idx" ON "CreditNote"("businessId", "dueAt");
CREATE INDEX IF NOT EXISTS "CreditNote_customerId_status_idx" ON "CreditNote"("customerId", "status");

CREATE INDEX IF NOT EXISTS "Customer_businessId_balance_idx" ON "Customer"("businessId", "balance");
CREATE INDEX IF NOT EXISTS "Product_businessId_active_idx" ON "Product"("businessId", "active");
CREATE INDEX IF NOT EXISTS "Product_businessId_active_name_idx" ON "Product"("businessId", "active", "name");
CREATE INDEX IF NOT EXISTS "Sale_businessId_paymentMethod_createdAt_idx" ON "Sale"("businessId", "paymentMethod", "createdAt");
CREATE INDEX IF NOT EXISTS "Sale_customerId_createdAt_idx" ON "Sale"("customerId", "createdAt");
