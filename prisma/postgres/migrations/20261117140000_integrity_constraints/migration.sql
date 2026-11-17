-- Restricciones de integridad para Postgres (Vercel/Neon/Supabase).
--
-- Las restricciones se añaden con NOT VALID para no bloquear el despliegue si
-- quedara alguna fila histórica incoherente; a partir de aquí todo INSERT y
-- UPDATE queda validado. La FK de WaitlistEntry se valida tras limpiar huérfanos.

-- Lista de espera: limpia referencias huérfanas antes de la FK.
UPDATE "WaitlistEntry"
SET "userId" = NULL
WHERE "userId" IS NOT NULL
  AND "userId" NOT IN (SELECT "id" FROM "User");

CREATE INDEX IF NOT EXISTS "WaitlistEntry_userId_idx" ON "WaitlistEntry"("userId");

ALTER TABLE "WaitlistEntry"
ADD CONSTRAINT "WaitlistEntry_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE
NOT VALID;

-- Un ticket de bróker solo puede existir una vez por despliegue. Los tickets
-- vacíos (órdenes sin confirmación) quedan fuera del índice.
CREATE UNIQUE INDEX IF NOT EXISTS "LiveOrder_deploymentId_ticket_key"
ON "LiveOrder"("deploymentId", "ticket")
WHERE "ticket" <> '';

-- Una cuenta no puede ocupar dos plazas del mismo equipo.
CREATE UNIQUE INDEX IF NOT EXISTS "TeamMember_ownerId_userId_key"
ON "TeamMember"("ownerId", "userId")
WHERE "userId" IS NOT NULL;

-- Estados y lados válidos.
ALTER TABLE "Deployment"
ADD CONSTRAINT "Deployment_status_check"
CHECK ("status" IN ('stopped', 'running', 'error')) NOT VALID;

ALTER TABLE "Deployment"
ADD CONSTRAINT "Deployment_mode_check"
CHECK ("mode" IN ('dry', 'live')) NOT VALID;

ALTER TABLE "Deployment"
ADD CONSTRAINT "Deployment_risk_check"
CHECK ("riskPct" >= 0 AND "riskPct" <= 100
  AND "maxDailyLossPct" >= 0 AND "maxDailyLossPct" <= 100) NOT VALID;

ALTER TABLE "LiveOrder"
ADD CONSTRAINT "LiveOrder_side_check"
CHECK ("side" IN ('long', 'short')) NOT VALID;

ALTER TABLE "LiveOrder"
ADD CONSTRAINT "LiveOrder_status_check"
CHECK ("status" IN ('open', 'closed', 'rejected')) NOT VALID;

ALTER TABLE "LiveOrder"
ADD CONSTRAINT "LiveOrder_amount_check"
CHECK ("volume" > 0 AND "entryPrice" >= 0) NOT VALID;

ALTER TABLE "Signal"
ADD CONSTRAINT "Signal_action_check"
CHECK ("action" IN ('open', 'close', 'modify', 'none')) NOT VALID;

ALTER TABLE "Signal"
ADD CONSTRAINT "Signal_status_check"
CHECK ("status" IN ('received', 'ignored', 'parsed', 'rejected', 'executed', 'error')) NOT VALID;

ALTER TABLE "AiProposal"
ADD CONSTRAINT "AiProposal_action_check"
CHECK ("action" IN ('long', 'short', 'wait')) NOT VALID;

ALTER TABLE "AiProposal"
ADD CONSTRAINT "AiProposal_status_check"
CHECK ("status" IN ('wait', 'open', 'entered', 'hit_target', 'hit_stop', 'expired', 'untracked')) NOT VALID;

ALTER TABLE "PriceAlert"
ADD CONSTRAINT "PriceAlert_direction_check"
CHECK ("direction" IN ('long', 'short')) NOT VALID;

ALTER TABLE "PriceAlert"
ADD CONSTRAINT "PriceAlert_status_check"
CHECK ("status" IN ('active', 'triggered', 'paused')) NOT VALID;

ALTER TABLE "PriceAlert"
ADD CONSTRAINT "PriceAlert_amount_check"
CHECK (("entry" IS NULL OR "entry" > 0)
  AND ("takeProfit" IS NULL OR "takeProfit" > 0)
  AND ("stopLoss" IS NULL OR "stopLoss" > 0)) NOT VALID;

ALTER TABLE "Integration"
ADD CONSTRAINT "Integration_kind_check"
CHECK ("kind" IN ('tradingview', 'binance', 'bybit', 'ctrader')) NOT VALID;

ALTER TABLE "Integration"
ADD CONSTRAINT "Integration_status_check"
CHECK ("status" IN ('disconnected', 'configured', 'connected', 'error')) NOT VALID;

ALTER TABLE "ExecutionSample"
ADD CONSTRAINT "ExecutionSample_mode_check"
CHECK ("mode" IN ('live', 'dry') AND "action" IN ('open', 'close')) NOT VALID;

ALTER TABLE "ExecutionSample"
ADD CONSTRAINT "ExecutionSample_amount_check"
CHECK ("volume" >= 0 AND "requestedPrice" >= 0 AND "filledPrice" >= 0) NOT VALID;

ALTER TABLE "TradeJournalEntry"
ADD CONSTRAINT "TradeJournalEntry_side_check"
CHECK ("side" IN ('long', 'short', '')) NOT VALID;

ALTER TABLE "TelegramChat"
ADD CONSTRAINT "TelegramChat_kind_check"
CHECK ("kind" IN ('canal', 'grupo')) NOT VALID;

ALTER TABLE "TeamMember"
ADD CONSTRAINT "TeamMember_acceptance_check"
CHECK (("acceptedAt" IS NULL) = ("userId" IS NULL)) NOT VALID;
