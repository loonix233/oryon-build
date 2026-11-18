-- Semáforo compartido para cálculos pesados cuando no hay Redis.
CREATE TABLE "HeavyQueueSlot" (
    "slot" INTEGER NOT NULL,
    "owner" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HeavyQueueSlot_pkey" PRIMARY KEY ("slot")
);

CREATE INDEX "HeavyQueueSlot_expiresAt_idx" ON "HeavyQueueSlot"("expiresAt");
