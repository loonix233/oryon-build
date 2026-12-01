-- AlterTable
ALTER TABLE "UsageEvent" ADD COLUMN "eventKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "UsageEvent_eventKey_key" ON "UsageEvent"("eventKey");
