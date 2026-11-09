-- CreateTable
CREATE TABLE "CopyRiskSetting" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "maxBasketLossPct" DOUBLE PRECISION NOT NULL DEFAULT 5,
    "maxCorrelation" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
    "windowDays" INTEGER NOT NULL DEFAULT 30,
    "autoPause" BOOLEAN NOT NULL DEFAULT true,
    "pausedUntil" TIMESTAMP(3),
    "lastCheckAt" TIMESTAMP(3),
    "lastBasketLossPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lastReason" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CopyRiskSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CopyRiskSetting_userId_key" ON "CopyRiskSetting"("userId");

-- CreateIndex
CREATE INDEX "CopyRiskSetting_enabled_lastCheckAt_idx" ON "CopyRiskSetting"("enabled", "lastCheckAt");

-- AddForeignKey
ALTER TABLE "CopyRiskSetting" ADD CONSTRAINT "CopyRiskSetting_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
