-- Importes y precios exactos.
--
-- SQLite no permite cambiar el tipo de una columna, así que se reconstruyen
-- las tablas afectadas. Se copian todos los datos y se recrean sus índices.
-- Los disparadores de integridad se crean en la migración siguiente, sobre las
-- tablas ya definitivas.

PRAGMA foreign_keys=OFF;

-- CreateTable
CREATE TABLE "new_LiveOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deploymentId" TEXT NOT NULL,
    "ticket" TEXT NOT NULL DEFAULT '',
    "side" TEXT NOT NULL,
    "volume" DECIMAL NOT NULL,
    "entryPrice" DECIMAL NOT NULL,
    "exitPrice" DECIMAL,
    "sl" DECIMAL,
    "tp" DECIMAL,
    "pnl" DECIMAL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "reason" TEXT NOT NULL DEFAULT '',
    "retcode" INTEGER NOT NULL DEFAULT 0,
    "openedBarTime" DATETIME,
    "closedBarTime" DATETIME,
    "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" DATETIME,
    CONSTRAINT "LiveOrder_deploymentId_fkey" FOREIGN KEY ("deploymentId") REFERENCES "Deployment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_LiveOrder" (
    "id", "deploymentId", "ticket", "side", "volume", "entryPrice",
    "exitPrice", "sl", "tp", "pnl", "status", "reason", "retcode",
    "openedBarTime", "closedBarTime", "openedAt", "closedAt"
)
SELECT
    "id", "deploymentId", "ticket", "side", "volume", "entryPrice",
    "exitPrice", "sl", "tp", "pnl", "status", "reason", "retcode",
    "openedBarTime", "closedBarTime", "openedAt", "closedAt"
FROM "LiveOrder";
DROP TABLE "LiveOrder";
ALTER TABLE "new_LiveOrder" RENAME TO "LiveOrder";
CREATE INDEX "LiveOrder_deploymentId_openedAt_idx" ON "LiveOrder"("deploymentId", "openedAt");
CREATE INDEX "LiveOrder_deploymentId_status_idx" ON "LiveOrder"("deploymentId", "status");

-- CreateTable
CREATE TABLE "new_LiveSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deploymentId" TEXT NOT NULL,
    "equity" DECIMAL NOT NULL,
    "balance" DECIMAL NOT NULL,
    "openPnl" DECIMAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LiveSnapshot_deploymentId_fkey" FOREIGN KEY ("deploymentId") REFERENCES "Deployment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_LiveSnapshot" (
    "id", "deploymentId", "equity", "balance", "openPnl", "createdAt"
)
SELECT
    "id", "deploymentId", "equity", "balance", "openPnl", "createdAt"
FROM "LiveSnapshot";
DROP TABLE "LiveSnapshot";
ALTER TABLE "new_LiveSnapshot" RENAME TO "LiveSnapshot";
CREATE INDEX "LiveSnapshot_deploymentId_createdAt_idx" ON "LiveSnapshot"("deploymentId", "createdAt");

-- CreateTable
CREATE TABLE "new_ExecutionSample" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "deploymentId" TEXT NOT NULL DEFAULT '',
    "versionId" TEXT NOT NULL DEFAULT '',
    "symbol" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'live',
    "action" TEXT NOT NULL,
    "side" TEXT NOT NULL DEFAULT '',
    "ticket" TEXT NOT NULL DEFAULT '',
    "requestedPrice" DECIMAL NOT NULL DEFAULT 0,
    "filledPrice" DECIMAL NOT NULL DEFAULT 0,
    "volume" DECIMAL NOT NULL DEFAULT 0,
    "spread" DECIMAL NOT NULL DEFAULT 0,
    "spreadPct" DECIMAL NOT NULL DEFAULT 0,
    "slippagePct" DECIMAL NOT NULL DEFAULT 0,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "retcode" INTEGER NOT NULL DEFAULT 0,
    "ok" BOOLEAN NOT NULL DEFAULT true,
    "reason" TEXT NOT NULL DEFAULT '',
    "session" TEXT NOT NULL DEFAULT '',
    "requestedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExecutionSample_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ExecutionSample" (
    "id", "userId", "deploymentId", "versionId", "symbol", "mode",
    "action", "side", "ticket", "requestedPrice", "filledPrice", "volume",
    "spread", "spreadPct", "slippagePct", "latencyMs", "retcode", "ok",
    "reason", "session", "requestedAt", "createdAt"
)
SELECT
    "id", "userId", "deploymentId", "versionId", "symbol", "mode",
    "action", "side", "ticket", "requestedPrice", "filledPrice", "volume",
    "spread", "spreadPct", "slippagePct", "latencyMs", "retcode", "ok",
    "reason", "session", "requestedAt", "createdAt"
FROM "ExecutionSample";
DROP TABLE "ExecutionSample";
ALTER TABLE "new_ExecutionSample" RENAME TO "ExecutionSample";
CREATE INDEX "ExecutionSample_userId_requestedAt_idx" ON "ExecutionSample"("userId", "requestedAt");
CREATE INDEX "ExecutionSample_deploymentId_requestedAt_idx" ON "ExecutionSample"("deploymentId", "requestedAt");
CREATE INDEX "ExecutionSample_userId_symbol_requestedAt_idx" ON "ExecutionSample"("userId", "symbol", "requestedAt");

-- CreateTable
CREATE TABLE "new_TradeJournalEntry" (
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
    "pnl" DECIMAL,
    "pnlPct" DECIMAL,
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
INSERT INTO "new_TradeJournalEntry" (
    "id", "userId", "deploymentId", "orderId", "strategyId", "versionId",
    "symbol", "side", "setup", "tags", "notes", "lesson", "screenshotUrl",
    "screenshotAlt", "pnl", "pnlPct", "openedAt", "closedAt", "rating",
    "createdAt", "updatedAt"
)
SELECT
    "id", "userId", "deploymentId", "orderId", "strategyId", "versionId",
    "symbol", "side", "setup", "tags", "notes", "lesson", "screenshotUrl",
    "screenshotAlt", "pnl", "pnlPct", "openedAt", "closedAt", "rating",
    "createdAt", "updatedAt"
FROM "TradeJournalEntry";
DROP TABLE "TradeJournalEntry";
ALTER TABLE "new_TradeJournalEntry" RENAME TO "TradeJournalEntry";
CREATE INDEX "TradeJournalEntry_userId_closedAt_idx" ON "TradeJournalEntry"("userId", "closedAt");
CREATE INDEX "TradeJournalEntry_userId_symbol_idx" ON "TradeJournalEntry"("userId", "symbol");
CREATE INDEX "TradeJournalEntry_deploymentId_closedAt_idx" ON "TradeJournalEntry"("deploymentId", "closedAt");

-- CreateTable
CREATE TABLE "new_PriceAlert" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "market" TEXT NOT NULL DEFAULT 'crypto',
    "direction" TEXT NOT NULL DEFAULT 'long',
    "entry" DECIMAL,
    "takeProfit" DECIMAL,
    "stopLoss" DECIMAL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "lastPrice" DECIMAL,
    "lastCheckedAt" DATETIME,
    "triggeredAt" DATETIME,
    "triggeredKind" TEXT,
    "lastError" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PriceAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_PriceAlert" (
    "id", "userId", "email", "symbol", "market", "direction", "entry",
    "takeProfit", "stopLoss", "status", "lastPrice", "lastCheckedAt",
    "triggeredAt", "triggeredKind", "lastError", "createdAt", "updatedAt"
)
SELECT
    "id", "userId", "email", "symbol", "market", "direction", "entry",
    "takeProfit", "stopLoss", "status", "lastPrice", "lastCheckedAt",
    "triggeredAt", "triggeredKind", "lastError", "createdAt", "updatedAt"
FROM "PriceAlert";
DROP TABLE "PriceAlert";
ALTER TABLE "new_PriceAlert" RENAME TO "PriceAlert";
CREATE INDEX "PriceAlert_userId_status_idx" ON "PriceAlert"("userId", "status");
CREATE INDEX "PriceAlert_status_updatedAt_idx" ON "PriceAlert"("status", "updatedAt");

-- CreateTable
CREATE TABLE "new_MirrorOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "linkId" TEXT NOT NULL,
    "sourceTicket" TEXT NOT NULL,
    "sourceSymbol" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "volume" DECIMAL NOT NULL,
    "destTicket" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'open',
    "error" TEXT NOT NULL DEFAULT '',
    "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" DATETIME,
    CONSTRAINT "MirrorOrder_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "MirrorLink" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_MirrorOrder" (
    "id", "linkId", "sourceTicket", "sourceSymbol", "symbol", "side",
    "volume", "destTicket", "status", "error", "openedAt", "closedAt"
)
SELECT
    "id", "linkId", "sourceTicket", "sourceSymbol", "symbol", "side",
    "volume", "destTicket", "status", "error", "openedAt", "closedAt"
FROM "MirrorOrder";
DROP TABLE "MirrorOrder";
ALTER TABLE "new_MirrorOrder" RENAME TO "MirrorOrder";
CREATE INDEX "MirrorOrder_linkId_status_idx" ON "MirrorOrder"("linkId", "status");
CREATE UNIQUE INDEX "MirrorOrder_linkId_sourceTicket_key" ON "MirrorOrder"("linkId", "sourceTicket");

-- CreateTable
CREATE TABLE "new_RunnerInfo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "lastSeenAt" DATETIME,
    "host" TEXT NOT NULL DEFAULT '',
    "account" TEXT NOT NULL DEFAULT '',
    "equity" DECIMAL NOT NULL DEFAULT 0,
    "running" TEXT NOT NULL DEFAULT '[]',
    "lastError" TEXT NOT NULL DEFAULT '',
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RunnerInfo_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_RunnerInfo" (
    "id", "userId", "lastSeenAt", "host", "account", "equity",
    "running", "lastError", "updatedAt"
)
SELECT
    "id", "userId", "lastSeenAt", "host", "account", "equity",
    "running", "lastError", "updatedAt"
FROM "RunnerInfo";
DROP TABLE "RunnerInfo";
ALTER TABLE "new_RunnerInfo" RENAME TO "RunnerInfo";
CREATE UNIQUE INDEX "RunnerInfo_userId_key" ON "RunnerInfo"("userId");

PRAGMA foreign_keys=ON;
