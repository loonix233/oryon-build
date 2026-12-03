-- Varias posiciones simultáneas y cierre por múltiplo de riesgo (R).
ALTER TABLE "Deployment" ADD COLUMN "maxOpenPositions" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Deployment" ADD COLUMN "closeAtR" DOUBLE PRECISION NOT NULL DEFAULT 0;
