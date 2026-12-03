-- Tamaño de cada orden configurable: % del equity, importe fijo o lotes.
ALTER TABLE "Deployment" ADD COLUMN "sizingMode" TEXT NOT NULL DEFAULT 'equityPct';
ALTER TABLE "Deployment" ADD COLUMN "fixedAmount" DECIMAL NOT NULL DEFAULT 0;
ALTER TABLE "Deployment" ADD COLUMN "fixedLots" REAL NOT NULL DEFAULT 0;
