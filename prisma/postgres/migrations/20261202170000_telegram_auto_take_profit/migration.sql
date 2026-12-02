-- AlterTable
ALTER TABLE "TelegramAccount" ADD COLUMN "autoTakeProfitEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TelegramAccount" ADD COLUMN "autoTakeProfitRr" DOUBLE PRECISION NOT NULL DEFAULT 1.5;
