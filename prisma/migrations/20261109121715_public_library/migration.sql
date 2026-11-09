-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_StrategyShare" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tokenHash" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "title" TEXT NOT NULL DEFAULT '',
    "summary" TEXT NOT NULL DEFAULT '',
    "tags" TEXT NOT NULL DEFAULT '',
    "publishedAt" DATETIME,
    "views" INTEGER NOT NULL DEFAULT 0,
    "clones" INTEGER NOT NULL DEFAULT 0,
    "netProfitPct" REAL NOT NULL DEFAULT 0,
    "maxDrawdownPct" REAL NOT NULL DEFAULT 0,
    "totalTrades" INTEGER NOT NULL DEFAULT 0,
    "winRatePct" REAL NOT NULL DEFAULT 0,
    "sharpe" REAL,
    "score" REAL NOT NULL DEFAULT 0,
    CONSTRAINT "StrategyShare_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "StrategyVersion" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_StrategyShare" ("createdAt", "id", "tokenHash", "versionId") SELECT "createdAt", "id", "tokenHash", "versionId" FROM "StrategyShare";
DROP TABLE "StrategyShare";
ALTER TABLE "new_StrategyShare" RENAME TO "StrategyShare";
CREATE UNIQUE INDEX "StrategyShare_tokenHash_key" ON "StrategyShare"("tokenHash");
CREATE UNIQUE INDEX "StrategyShare_versionId_key" ON "StrategyShare"("versionId");
CREATE INDEX "StrategyShare_isPublic_publishedAt_idx" ON "StrategyShare"("isPublic", "publishedAt");
CREATE INDEX "StrategyShare_isPublic_score_idx" ON "StrategyShare"("isPublic", "score");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "bio" TEXT NOT NULL DEFAULT '',
    "passwordHash" TEXT NOT NULL DEFAULT '',
    "emailVerifiedAt" DATETIME,
    "aiBaseUrl" TEXT NOT NULL DEFAULT '',
    "aiApiKey" TEXT NOT NULL DEFAULT '',
    "aiModel" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "runnerTokenHash" TEXT NOT NULL DEFAULT '',
    "pairingCodeHash" TEXT NOT NULL DEFAULT '',
    "pairingExpiresAt" DATETIME,
    "runnerPairedAt" DATETIME
);
INSERT INTO "new_User" ("aiApiKey", "aiBaseUrl", "aiModel", "createdAt", "email", "emailVerifiedAt", "id", "name", "pairingCodeHash", "pairingExpiresAt", "passwordHash", "runnerPairedAt", "runnerTokenHash") SELECT "aiApiKey", "aiBaseUrl", "aiModel", "createdAt", "email", "emailVerifiedAt", "id", "name", "pairingCodeHash", "pairingExpiresAt", "passwordHash", "runnerPairedAt", "runnerTokenHash" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_pairingCodeHash_idx" ON "User"("pairingCodeHash");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
