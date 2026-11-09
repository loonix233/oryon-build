-- CreateTable
CREATE TABLE "StrategyMonitor" (
    "id" TEXT NOT NULL PRIMARY KEY,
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
    "maxDrawdownPct" REAL NOT NULL DEFAULT 0,
    "minNetProfitPct" REAL,
    "minWinRatePct" REAL,
    "lastRunAt" DATETIME,
    "nextRunAt" DATETIME,
    "lastStatus" TEXT NOT NULL DEFAULT 'pending',
    "lastMessage" TEXT NOT NULL DEFAULT '',
    "lastRegime" TEXT NOT NULL DEFAULT '',
    "lastMetrics" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StrategyMonitor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StrategyMonitor_strategyId_fkey" FOREIGN KEY ("strategyId") REFERENCES "Strategy" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StrategyMonitor_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "StrategyVersion" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StrategyMonitorRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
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
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    CONSTRAINT "StrategyMonitorRun_monitorId_fkey" FOREIGN KEY ("monitorId") REFERENCES "StrategyMonitor" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TradeJournalEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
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
    "pnl" REAL,
    "pnlPct" REAL,
    "openedAt" DATETIME,
    "closedAt" DATETIME,
    "rating" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TradeJournalEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TradeJournalEntry_deploymentId_fkey" FOREIGN KEY ("deploymentId") REFERENCES "Deployment" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TradeJournalEntry_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "LiveOrder" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TradeJournalEntry_strategyId_fkey" FOREIGN KEY ("strategyId") REFERENCES "Strategy" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TradeJournalEntry_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "StrategyVersion" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_NotificationSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "emailEnabled" BOOLEAN NOT NULL DEFAULT true,
    "emailTo" TEXT NOT NULL DEFAULT '',
    "telegramEnabled" BOOLEAN NOT NULL DEFAULT false,
    "telegramChatId" TEXT NOT NULL DEFAULT '',
    "webhookEnabled" BOOLEAN NOT NULL DEFAULT false,
    "webhookUrl" TEXT NOT NULL DEFAULT '',
    "webhookSecret" TEXT NOT NULL DEFAULT '',
    "pushEnabled" BOOLEAN NOT NULL DEFAULT true,
    "botStopped" BOOLEAN NOT NULL DEFAULT true,
    "botFailed" BOOLEAN NOT NULL DEFAULT true,
    "dailyLoss" BOOLEAN NOT NULL DEFAULT true,
    "runnerDown" BOOLEAN NOT NULL DEFAULT true,
    "signalExecuted" BOOLEAN NOT NULL DEFAULT true,
    "orderRejected" BOOLEAN NOT NULL DEFAULT true,
    "monitorAlert" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "NotificationSetting_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_NotificationSetting" ("botFailed", "botStopped", "createdAt", "dailyLoss", "emailEnabled", "emailTo", "id", "orderRejected", "pushEnabled", "runnerDown", "signalExecuted", "telegramChatId", "telegramEnabled", "updatedAt", "userId", "webhookEnabled", "webhookSecret", "webhookUrl") SELECT "botFailed", "botStopped", "createdAt", "dailyLoss", "emailEnabled", "emailTo", "id", "orderRejected", "pushEnabled", "runnerDown", "signalExecuted", "telegramChatId", "telegramEnabled", "updatedAt", "userId", "webhookEnabled", "webhookSecret", "webhookUrl" FROM "NotificationSetting";
DROP TABLE "NotificationSetting";
ALTER TABLE "new_NotificationSetting" RENAME TO "NotificationSetting";
CREATE UNIQUE INDEX "NotificationSetting_userId_key" ON "NotificationSetting"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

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
