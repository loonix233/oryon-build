-- Importes y precios exactos en Postgres.
--
-- DECIMAL(65,30) es el tipo por defecto que Prisma usa para `Decimal`:
-- conserva 30 decimales y evita la deriva del punto flotante.

ALTER TABLE "LiveOrder"
ALTER COLUMN "volume" TYPE DECIMAL(65,30) USING "volume"::decimal(65,30),
ALTER COLUMN "entryPrice" TYPE DECIMAL(65,30) USING "entryPrice"::decimal(65,30),
ALTER COLUMN "exitPrice" TYPE DECIMAL(65,30) USING "exitPrice"::decimal(65,30),
ALTER COLUMN "sl" TYPE DECIMAL(65,30) USING "sl"::decimal(65,30),
ALTER COLUMN "tp" TYPE DECIMAL(65,30) USING "tp"::decimal(65,30),
ALTER COLUMN "pnl" TYPE DECIMAL(65,30) USING "pnl"::decimal(65,30);

ALTER TABLE "LiveSnapshot"
ALTER COLUMN "equity" TYPE DECIMAL(65,30) USING "equity"::decimal(65,30),
ALTER COLUMN "balance" TYPE DECIMAL(65,30) USING "balance"::decimal(65,30),
ALTER COLUMN "openPnl" TYPE DECIMAL(65,30) USING "openPnl"::decimal(65,30);

ALTER TABLE "ExecutionSample"
ALTER COLUMN "requestedPrice" TYPE DECIMAL(65,30) USING "requestedPrice"::decimal(65,30),
ALTER COLUMN "filledPrice" TYPE DECIMAL(65,30) USING "filledPrice"::decimal(65,30),
ALTER COLUMN "volume" TYPE DECIMAL(65,30) USING "volume"::decimal(65,30),
ALTER COLUMN "spread" TYPE DECIMAL(65,30) USING "spread"::decimal(65,30),
ALTER COLUMN "spreadPct" TYPE DECIMAL(65,30) USING "spreadPct"::decimal(65,30),
ALTER COLUMN "slippagePct" TYPE DECIMAL(65,30) USING "slippagePct"::decimal(65,30);

ALTER TABLE "TradeJournalEntry"
ALTER COLUMN "pnl" TYPE DECIMAL(65,30) USING "pnl"::decimal(65,30),
ALTER COLUMN "pnlPct" TYPE DECIMAL(65,30) USING "pnlPct"::decimal(65,30);

ALTER TABLE "PriceAlert"
ALTER COLUMN "entry" TYPE DECIMAL(65,30) USING "entry"::decimal(65,30),
ALTER COLUMN "takeProfit" TYPE DECIMAL(65,30) USING "takeProfit"::decimal(65,30),
ALTER COLUMN "stopLoss" TYPE DECIMAL(65,30) USING "stopLoss"::decimal(65,30),
ALTER COLUMN "lastPrice" TYPE DECIMAL(65,30) USING "lastPrice"::decimal(65,30);

ALTER TABLE "MirrorOrder"
ALTER COLUMN "volume" TYPE DECIMAL(65,30) USING "volume"::decimal(65,30);

ALTER TABLE "RunnerInfo"
ALTER COLUMN "equity" TYPE DECIMAL(65,30) USING "equity"::decimal(65,30);
