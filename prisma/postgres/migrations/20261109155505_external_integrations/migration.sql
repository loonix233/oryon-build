-- CreateTable
CREATE TABLE "Integration" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "tokenHash" TEXT NOT NULL DEFAULT '',
    "secretEncrypted" TEXT NOT NULL DEFAULT '',
    "config" JSONB,
    "status" TEXT NOT NULL DEFAULT 'disconnected',
    "lastError" TEXT NOT NULL DEFAULT '',
    "lastCheckedAt" TIMESTAMP(3),
    "lastEventAt" TIMESTAMP(3),
    "eventCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Integration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Integration_userId_kind_idx" ON "Integration"("userId", "kind");

-- CreateIndex
CREATE INDEX "Integration_tokenHash_idx" ON "Integration"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "Integration_userId_kind_label_key" ON "Integration"("userId", "kind", "label");

-- AddForeignKey
ALTER TABLE "Integration" ADD CONSTRAINT "Integration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
