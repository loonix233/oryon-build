-- AlterTable
ALTER TABLE "TelegramAccount" ADD COLUMN "autoTakeProfitEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TelegramAccount" ADD COLUMN "autoTakeProfitRr" REAL NOT NULL DEFAULT 1.5;
