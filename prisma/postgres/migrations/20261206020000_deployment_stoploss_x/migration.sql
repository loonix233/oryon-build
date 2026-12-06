-- Stop loss en dinero: importe × x. 0 = usar el stop de la estrategia.
ALTER TABLE "Deployment" ADD COLUMN "stopLossX" DOUBLE PRECISION NOT NULL DEFAULT 0;
