import { prisma } from "@/lib/db";

/**
 * Tablas de monitor y diario.
 *
 * En Vercel/Postgres las crea la migración. La app de escritorio conserva su
 * SQLite entre versiones, así que se crean aquí si faltan. Todo es idempotente.
 */
const TABLES = [
  `CREATE TABLE IF NOT EXISTS "StrategyMonitor" (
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
  )`,
  `CREATE INDEX IF NOT EXISTS "StrategyMonitor_userId_enabled_nextRunAt_idx" ON "StrategyMonitor"("userId", "enabled", "nextRunAt")`,
  `CREATE INDEX IF NOT EXISTS "StrategyMonitor_strategyId_createdAt_idx" ON "StrategyMonitor"("strategyId", "createdAt")`,
  `CREATE TABLE IF NOT EXISTS "StrategyMonitorRun" (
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
  )`,
  `CREATE INDEX IF NOT EXISTS "StrategyMonitorRun_monitorId_startedAt_idx" ON "StrategyMonitorRun"("monitorId", "startedAt")`,
  `CREATE TABLE IF NOT EXISTS "TradeJournalEntry" (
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
  )`,
  `CREATE INDEX IF NOT EXISTS "TradeJournalEntry_userId_closedAt_idx" ON "TradeJournalEntry"("userId", "closedAt")`,
  `CREATE INDEX IF NOT EXISTS "TradeJournalEntry_userId_symbol_idx" ON "TradeJournalEntry"("userId", "symbol")`,
  `CREATE INDEX IF NOT EXISTS "TradeJournalEntry_deploymentId_closedAt_idx" ON "TradeJournalEntry"("deploymentId", "closedAt")`,
  `CREATE TABLE IF NOT EXISTS "CopyRiskSetting" (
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
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "CopyRiskSetting_userId_key" ON "CopyRiskSetting"("userId")`,
  `CREATE INDEX IF NOT EXISTS "CopyRiskSetting_enabled_lastCheckAt_idx" ON "CopyRiskSetting"("enabled", "lastCheckAt")`,
  `CREATE TABLE IF NOT EXISTS "Integration" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "tokenHash" TEXT NOT NULL DEFAULT '',
    "secretEncrypted" TEXT NOT NULL DEFAULT '',
    "config" JSONB,
    "status" TEXT NOT NULL DEFAULT 'disconnected',
    "lastError" TEXT NOT NULL DEFAULT '',
    "lastCheckedAt" DATETIME,
    "lastEventAt" DATETIME,
    "eventCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Integration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS "Integration_userId_kind_idx" ON "Integration"("userId", "kind")`,
  `CREATE INDEX IF NOT EXISTS "Integration_tokenHash_idx" ON "Integration"("tokenHash")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Integration_userId_kind_label_key" ON "Integration"("userId", "kind", "label")`,
  `CREATE TABLE IF NOT EXISTS "PriceAlert" (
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
  )`,
  `CREATE INDEX IF NOT EXISTS "PriceAlert_userId_status_idx" ON "PriceAlert"("userId", "status")`,
  `CREATE INDEX IF NOT EXISTS "PriceAlert_status_updatedAt_idx" ON "PriceAlert"("status", "updatedAt")`,
];

let ensured = false;

export async function ensureTradingFeatureSchema(): Promise<void> {
  if (ensured) return;
  if (!(process.env.DATABASE_URL ?? "").startsWith("file:")) {
    ensured = true;
    return;
  }
  for (const statement of TABLES) {
    await prisma.$executeRawUnsafe(statement);
  }
  ensured = true;
}
