/*
  Warnings:

  - Added the required column `key` to the `Dataset` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `Dataset` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BacktestRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "versionId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'completed',
    "metrics" JSONB NOT NULL,
    "equityCurve" JSONB,
    "dataSource" TEXT NOT NULL DEFAULT 'synthetic',
    "provider" TEXT NOT NULL DEFAULT '',
    "symbol" TEXT NOT NULL DEFAULT '',
    "timeframe" TEXT NOT NULL DEFAULT '',
    "bars" INTEGER NOT NULL,
    "datasetId" TEXT,
    "netProfitPct" REAL NOT NULL DEFAULT 0,
    "maxDrawdownPct" REAL NOT NULL DEFAULT 0,
    "totalTrades" INTEGER NOT NULL DEFAULT 0,
    "winRatePct" REAL NOT NULL DEFAULT 0,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    CONSTRAINT "BacktestRun_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "StrategyVersion" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BacktestRun_datasetId_fkey" FOREIGN KEY ("datasetId") REFERENCES "Dataset" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_BacktestRun" ("bars", "dataSource", "equityCurve", "finishedAt", "id", "maxDrawdownPct", "metrics", "netProfitPct", "provider", "startedAt", "status", "symbol", "timeframe", "totalTrades", "versionId", "winRatePct") SELECT "bars", "dataSource", "equityCurve", "finishedAt", "id", "maxDrawdownPct", "metrics", "netProfitPct", "provider", "startedAt", "status", "symbol", "timeframe", "totalTrades", "versionId", "winRatePct" FROM "BacktestRun";
DROP TABLE "BacktestRun";
ALTER TABLE "new_BacktestRun" RENAME TO "BacktestRun";
CREATE INDEX "BacktestRun_versionId_startedAt_idx" ON "BacktestRun"("versionId", "startedAt");
CREATE INDEX "BacktestRun_datasetId_idx" ON "BacktestRun"("datasetId");
CREATE TABLE "new_Dataset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "market" TEXT NOT NULL,
    "timeframe" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "from" DATETIME NOT NULL,
    "to" DATETIME NOT NULL,
    "bars" INTEGER NOT NULL DEFAULT 0,
    "candles" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Dataset" ("createdAt", "from", "id", "market", "provider", "symbol", "timeframe", "to") SELECT "createdAt", "from", "id", "market", "provider", "symbol", "timeframe", "to" FROM "Dataset";
DROP TABLE "Dataset";
ALTER TABLE "new_Dataset" RENAME TO "Dataset";
CREATE UNIQUE INDEX "Dataset_key_key" ON "Dataset"("key");
CREATE INDEX "Dataset_updatedAt_idx" ON "Dataset"("updatedAt");
CREATE UNIQUE INDEX "Dataset_symbol_timeframe_provider_from_to_key" ON "Dataset"("symbol", "timeframe", "provider", "from", "to");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
