-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN "termsAcceptedAt" TIMESTAMP(3);
ALTER TABLE "Subscription" ADD COLUMN "termsVersion" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Subscription" ADD COLUMN "withdrawalWaiverAt" TIMESTAMP(3);
ALTER TABLE "Subscription" ADD COLUMN "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false;
