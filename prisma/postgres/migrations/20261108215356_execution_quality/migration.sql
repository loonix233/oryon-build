-- CreateTable
CREATE TABLE "ExecutionSample" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "deploymentId" TEXT NOT NULL DEFAULT '',
    "versionId" TEXT NOT NULL DEFAULT '',
    "symbol" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'live',
    "action" TEXT NOT NULL,
    "side" TEXT NOT NULL DEFAULT '',
    "ticket" TEXT NOT NULL DEFAULT '',
    "requestedPrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "filledPrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "volume" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "spread" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "spreadPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "slippagePct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "retcode" INTEGER NOT NULL DEFAULT 0,
    "ok" BOOLEAN NOT NULL DEFAULT true,
    "reason" TEXT NOT NULL DEFAULT '',
    "session" TEXT NOT NULL DEFAULT '',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExecutionSample_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExecutionSample_userId_requestedAt_idx" ON "ExecutionSample"("userId", "requestedAt");

-- CreateIndex
CREATE INDEX "ExecutionSample_deploymentId_requestedAt_idx" ON "ExecutionSample"("deploymentId", "requestedAt");

-- CreateIndex
CREATE INDEX "ExecutionSample_userId_symbol_requestedAt_idx" ON "ExecutionSample"("userId", "symbol", "requestedAt");

-- AddForeignKey
ALTER TABLE "ExecutionSample" ADD CONSTRAINT "ExecutionSample_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
