-- Tamaño de cada orden configurable: % del equity, importe fijo o lotes.
ALTER TABLE "Deployment" ADD COLUMN "sizingMode" TEXT NOT NULL DEFAULT 'equityPct';
ALTER TABLE "Deployment" ADD COLUMN "fixedAmount" DECIMAL(18, 2) NOT NULL DEFAULT 0;
ALTER TABLE "Deployment" ADD COLUMN "fixedLots" DOUBLE PRECISION NOT NULL DEFAULT 0;
