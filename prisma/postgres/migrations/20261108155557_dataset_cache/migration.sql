-- AlterTable
ALTER TABLE "BacktestRun" ADD COLUMN     "datasetId" TEXT;

-- AlterTable
ALTER TABLE "Dataset" ADD COLUMN     "bars" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "candles" JSONB,
ADD COLUMN     "key" TEXT NOT NULL DEFAULT md5(random()::text || clock_timestamp()::text),
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "BacktestRun_datasetId_idx" ON "BacktestRun"("datasetId");

-- CreateIndex
CREATE UNIQUE INDEX "Dataset_key_key" ON "Dataset"("key");

-- CreateIndex
CREATE INDEX "Dataset_updatedAt_idx" ON "Dataset"("updatedAt");

-- AddForeignKey
ALTER TABLE "BacktestRun" ADD CONSTRAINT "BacktestRun_datasetId_fkey" FOREIGN KEY ("datasetId") REFERENCES "Dataset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
