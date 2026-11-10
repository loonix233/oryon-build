-- CreateTable
CREATE TABLE "PriceAlert" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "market" TEXT NOT NULL DEFAULT 'crypto',
    "direction" TEXT NOT NULL DEFAULT 'long',
    "entry" REAL,
    "takeProfit" REAL,
    "stopLoss" REAL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "lastPrice" REAL,
    "lastCheckedAt" DATETIME,
    "triggeredAt" DATETIME,
    "triggeredKind" TEXT,
    "lastError" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PriceAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PriceAlert_userId_status_idx" ON "PriceAlert"("userId", "status");

-- CreateIndex
CREATE INDEX "PriceAlert_status_updatedAt_idx" ON "PriceAlert"("status", "updatedAt");
