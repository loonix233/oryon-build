-- Semáforo compartido para cálculos pesados cuando no hay Redis.
CREATE TABLE "HeavyQueueSlot" (
    "slot" INTEGER NOT NULL PRIMARY KEY,
    "owner" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

CREATE INDEX "HeavyQueueSlot_expiresAt_idx" ON "HeavyQueueSlot"("expiresAt");
