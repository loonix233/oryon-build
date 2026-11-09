-- CreateTable
CREATE TABLE "StrategyMonitor" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "strategyId" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "frequency" TEXT NOT NULL DEFAULT 'daily',
    "hourUtc" INTEGER NOT NULL DEFAULT 7,
    "weekday" INTEGER NOT NULL DEFAULT 1,
    "dataSource" TEXT NOT NULL DEFAULT 'real',
    "bars" INTEGER NOT NULL DEFAULT 1500,
    "alertOnRegimeChange" BOOLEAN NOT NULL DEFAULT true,
    "maxDrawdownPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "minNetProfitPct" DOUBLE PRECISION,
    "minWinRatePct" DOUBLE PRECISION,
    "lastRunAt" TIMESTAMP(3),
    "nextRunAt" TIMESTAMP(3),
    "lastStatus" TEXT NOT NULL DEFAULT 'pending',
    "lastMessage" TEXT NOT NULL DEFAULT '',
    "lastRegime" TEXT NOT NULL DEFAULT '',
    "lastMetrics" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StrategyMonitor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StrategyMonitorRun" (
    "id" TEXT NOT NULL,
    "monitorId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ok',
    "regime" TEXT NOT NULL DEFAULT '',
    "previousRegime" TEXT NOT NULL DEFAULT '',
    "regimeChanged" BOOLEAN NOT NULL DEFAULT false,
    "title" TEXT NOT NULL DEFAULT '',
    "summary" TEXT NOT NULL DEFAULT '',
    "metrics" JSONB,
    "warnings" JSONB,
    "dataSource" TEXT NOT NULL DEFAULT '',
    "provider" TEXT NOT NULL DEFAULT '',
    "bars" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "StrategyMonitorRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TradeJournalEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "deploymentId" TEXT,
    "orderId" TEXT,
    "strategyId" TEXT,
    "versionId" TEXT,
    "symbol" TEXT NOT NULL DEFAULT '',
    "side" TEXT NOT NULL DEFAULT '',
    "setup" TEXT NOT NULL DEFAULT '',
    "tags" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "lesson" TEXT NOT NULL DEFAULT '',
    "screenshotUrl" TEXT NOT NULL DEFAULT '',
    "screenshotAlt" TEXT NOT NULL DEFAULT '',
    "pnl" DOUBLE PRECISION,
    "pnlPct" DOUBLE PRECISION,
    "openedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "rating" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TradeJournalEntry_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "NotificationSetting" ADD COLUMN "monitorAlert" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE INDEX "StrategyMonitor_userId_enabled_nextRunAt_idx" ON "StrategyMonitor"("userId", "enabled", "nextRunAt");

-- CreateIndex
CREATE INDEX "StrategyMonitor_strategyId_createdAt_idx" ON "StrategyMonitor"("strategyId", "createdAt");

-- CreateIndex
CREATE INDEX "StrategyMonitorRun_monitorId_startedAt_idx" ON "StrategyMonitorRun"("monitorId", "startedAt");

-- CreateIndex
CREATE INDEX "TradeJournalEntry_userId_closedAt_idx" ON "TradeJournalEntry"("userId", "closedAt");

-- CreateIndex
CREATE INDEX "TradeJournalEntry_userId_symbol_idx" ON "TradeJournalEntry"("userId", "symbol");

-- CreateIndex
CREATE INDEX "TradeJournalEntry_deploymentId_closedAt_idx" ON "TradeJournalEntry"("deploymentId", "closedAt");

-- AddForeignKey
ALTER TABLE "StrategyMonitor" ADD CONSTRAINT "StrategyMonitor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StrategyMonitor" ADD CONSTRAINT "StrategyMonitor_strategyId_fkey" FOREIGN KEY ("strategyId") REFERENCES "Strategy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StrategyMonitor" ADD CONSTRAINT "StrategyMonitor_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "StrategyVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StrategyMonitorRun" ADD CONSTRAINT "StrategyMonitorRun_monitorId_fkey" FOREIGN KEY ("monitorId") REFERENCES "StrategyMonitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradeJournalEntry" ADD CONSTRAINT "TradeJournalEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradeJournalEntry" ADD CONSTRAINT "TradeJournalEntry_deploymentId_fkey" FOREIGN KEY ("deploymentId") REFERENCES "Deployment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradeJournalEntry" ADD CONSTRAINT "TradeJournalEntry_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "LiveOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradeJournalEntry" ADD CONSTRAINT "TradeJournalEntry_strategyId_fkey" FOREIGN KEY ("strategyId") REFERENCES "Strategy"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradeJournalEntry" ADD CONSTRAINT "TradeJournalEntry_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "StrategyVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
