-- Columnas de auto-ejecución y bot de Telegram que faltaban en producción.
-- También crea las tablas de canales/chats de Telegram y las claves de IA.
ALTER TABLE "TelegramAccount" ADD COLUMN     "autoExecuteAllowReal" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "autoExecuteEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "autoExecuteMaxPositions" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "autoExecuteMinConfidence" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
ADD COLUMN     "autoExecuteRiskPct" DOUBLE PRECISION NOT NULL DEFAULT 1,
ADD COLUMN     "botId" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "botOffset" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "botReadsAll" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "botUsername" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "mode" TEXT NOT NULL DEFAULT 'user',
ADD COLUMN     "signalRetentionDays" INTEGER NOT NULL DEFAULT 7;

ALTER TABLE "User" ADD COLUMN     "aiApiKey" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "aiBaseUrl" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "aiModel" TEXT NOT NULL DEFAULT '';

CREATE TABLE "TelegramChannel" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "chatId" TEXT NOT NULL DEFAULT '',
    "title" TEXT NOT NULL DEFAULT '',
    "username" TEXT NOT NULL DEFAULT '',
    "lastMessageId" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastCheckedAt" TIMESTAMP(3),
    "lastError" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TelegramChannel_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TelegramChat" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "kind" TEXT NOT NULL DEFAULT 'canal',
    "username" TEXT NOT NULL DEFAULT '',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TelegramChat_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TelegramChannel_userId_enabled_idx" ON "TelegramChannel"("userId", "enabled");
CREATE UNIQUE INDEX "TelegramChannel_userId_ref_key" ON "TelegramChannel"("userId", "ref");
CREATE INDEX "TelegramChat_userId_enabled_idx" ON "TelegramChat"("userId", "enabled");
CREATE UNIQUE INDEX "TelegramChat_userId_chatId_key" ON "TelegramChat"("userId", "chatId");

ALTER TABLE "TelegramChannel" ADD CONSTRAINT "TelegramChannel_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TelegramChat" ADD CONSTRAINT "TelegramChat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
