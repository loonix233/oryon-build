-- CreateTable
CREATE TABLE "StrategyShare" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tokenHash" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StrategyShare_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "StrategyVersion" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "StrategyShare_tokenHash_key" ON "StrategyShare"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "StrategyShare_versionId_key" ON "StrategyShare"("versionId");
