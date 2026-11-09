-- CreateTable
CREATE TABLE "CopyRiskSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "maxBasketLossPct" REAL NOT NULL DEFAULT 5,
    "maxCorrelation" REAL NOT NULL DEFAULT 0.8,
    "windowDays" INTEGER NOT NULL DEFAULT 30,
    "autoPause" BOOLEAN NOT NULL DEFAULT true,
    "pausedUntil" DATETIME,
    "lastCheckAt" DATETIME,
    "lastBasketLossPct" REAL NOT NULL DEFAULT 0,
    "lastReason" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CopyRiskSetting_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "CopyRiskSetting_userId_key" ON "CopyRiskSetting"("userId");

-- CreateIndex
CREATE INDEX "CopyRiskSetting_enabled_lastCheckAt_idx" ON "CopyRiskSetting"("enabled", "lastCheckAt");
