-- Varias posiciones simultáneas y cierre por múltiplo de riesgo (R).
ALTER TABLE "Deployment" ADD COLUMN "maxOpenPositions" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Deployment" ADD COLUMN "closeAtR" REAL NOT NULL DEFAULT 0;
