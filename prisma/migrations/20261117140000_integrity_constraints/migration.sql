-- Restricciones de integridad para SQLite (local y escritorio).
--
-- SQLite no permite añadir una FK a una tabla existente sin reconstruirla, así
-- que WaitlistEntry se copia a una tabla nueva. El resto se resuelve con
-- índices parciales y disparadores: son aditivos y no tocan los datos.

-- Lista de espera: limpia referencias huérfanas antes de la FK.
UPDATE "WaitlistEntry"
SET "userId" = NULL
WHERE "userId" IS NOT NULL
  AND "userId" NOT IN (SELECT "id" FROM "User");

CREATE TABLE "new_WaitlistEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "plan" TEXT NOT NULL DEFAULT 'pro',
    "message" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'precios',
    "userId" TEXT,
    "consentAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WaitlistEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_WaitlistEntry" (
    "id", "email", "name", "plan", "message", "source",
    "userId", "consentAt", "createdAt"
)
SELECT
    "id", "email", "name", "plan", "message", "source",
    "userId", "consentAt", "createdAt"
FROM "WaitlistEntry";

DROP TABLE "WaitlistEntry";
ALTER TABLE "new_WaitlistEntry" RENAME TO "WaitlistEntry";

CREATE UNIQUE INDEX "WaitlistEntry_email_plan_key" ON "WaitlistEntry"("email", "plan");
CREATE INDEX "WaitlistEntry_plan_createdAt_idx" ON "WaitlistEntry"("plan", "createdAt");
CREATE INDEX "WaitlistEntry_userId_idx" ON "WaitlistEntry"("userId");

-- Un ticket de bróker solo puede existir una vez por despliegue. Los tickets
-- vacíos (órdenes sin confirmación) quedan fuera del índice.
CREATE UNIQUE INDEX "LiveOrder_deploymentId_ticket_key"
ON "LiveOrder"("deploymentId", "ticket")
WHERE "ticket" <> '';

-- Una cuenta no puede ocupar dos plazas del mismo equipo.
CREATE UNIQUE INDEX "TeamMember_ownerId_userId_key"
ON "TeamMember"("ownerId", "userId")
WHERE "userId" IS NOT NULL;

-- Estados y lados válidos.
CREATE TRIGGER "Deployment_status_check_insert"
BEFORE INSERT ON "Deployment"
WHEN NEW."status" NOT IN ('stopped', 'running', 'error')
BEGIN SELECT RAISE(ABORT, 'Deployment.status no válido'); END;

CREATE TRIGGER "Deployment_status_check_update"
BEFORE UPDATE OF "status" ON "Deployment"
WHEN NEW."status" NOT IN ('stopped', 'running', 'error')
BEGIN SELECT RAISE(ABORT, 'Deployment.status no válido'); END;

CREATE TRIGGER "Deployment_mode_check_insert"
BEFORE INSERT ON "Deployment"
WHEN NEW."mode" NOT IN ('dry', 'live')
BEGIN SELECT RAISE(ABORT, 'Deployment.mode no válido'); END;

CREATE TRIGGER "Deployment_mode_check_update"
BEFORE UPDATE OF "mode" ON "Deployment"
WHEN NEW."mode" NOT IN ('dry', 'live')
BEGIN SELECT RAISE(ABORT, 'Deployment.mode no válido'); END;

CREATE TRIGGER "Deployment_risk_check_insert"
BEFORE INSERT ON "Deployment"
WHEN NEW."riskPct" < 0 OR NEW."riskPct" > 100
  OR NEW."maxDailyLossPct" < 0 OR NEW."maxDailyLossPct" > 100
BEGIN SELECT RAISE(ABORT, 'Deployment.riskPct fuera de rango'); END;

CREATE TRIGGER "Deployment_risk_check_update"
BEFORE UPDATE OF "riskPct", "maxDailyLossPct" ON "Deployment"
WHEN NEW."riskPct" < 0 OR NEW."riskPct" > 100
  OR NEW."maxDailyLossPct" < 0 OR NEW."maxDailyLossPct" > 100
BEGIN SELECT RAISE(ABORT, 'Deployment.riskPct fuera de rango'); END;

CREATE TRIGGER "LiveOrder_side_check_insert"
BEFORE INSERT ON "LiveOrder"
WHEN NEW."side" NOT IN ('long', 'short')
BEGIN SELECT RAISE(ABORT, 'LiveOrder.side no válido'); END;

CREATE TRIGGER "LiveOrder_side_check_update"
BEFORE UPDATE OF "side" ON "LiveOrder"
WHEN NEW."side" NOT IN ('long', 'short')
BEGIN SELECT RAISE(ABORT, 'LiveOrder.side no válido'); END;

CREATE TRIGGER "LiveOrder_status_check_insert"
BEFORE INSERT ON "LiveOrder"
WHEN NEW."status" NOT IN ('open', 'closed', 'rejected')
BEGIN SELECT RAISE(ABORT, 'LiveOrder.status no válido'); END;

CREATE TRIGGER "LiveOrder_status_check_update"
BEFORE UPDATE OF "status" ON "LiveOrder"
WHEN NEW."status" NOT IN ('open', 'closed', 'rejected')
BEGIN SELECT RAISE(ABORT, 'LiveOrder.status no válido'); END;

CREATE TRIGGER "LiveOrder_amount_check_insert"
BEFORE INSERT ON "LiveOrder"
WHEN NEW."volume" <= 0 OR NEW."entryPrice" < 0
BEGIN SELECT RAISE(ABORT, 'LiveOrder.volume o entryPrice no válido'); END;

CREATE TRIGGER "LiveOrder_amount_check_update"
BEFORE UPDATE OF "volume", "entryPrice" ON "LiveOrder"
WHEN NEW."volume" <= 0 OR NEW."entryPrice" < 0
BEGIN SELECT RAISE(ABORT, 'LiveOrder.volume o entryPrice no válido'); END;

CREATE TRIGGER "Signal_action_check_insert"
BEFORE INSERT ON "Signal"
WHEN NEW."action" NOT IN ('open', 'close', 'modify', 'none')
BEGIN SELECT RAISE(ABORT, 'Signal.action no válido'); END;

CREATE TRIGGER "Signal_action_check_update"
BEFORE UPDATE OF "action" ON "Signal"
WHEN NEW."action" NOT IN ('open', 'close', 'modify', 'none')
BEGIN SELECT RAISE(ABORT, 'Signal.action no válido'); END;

CREATE TRIGGER "Signal_status_check_insert"
BEFORE INSERT ON "Signal"
WHEN NEW."status" NOT IN ('received', 'ignored', 'parsed', 'rejected', 'executed', 'error')
BEGIN SELECT RAISE(ABORT, 'Signal.status no válido'); END;

CREATE TRIGGER "Signal_status_check_update"
BEFORE UPDATE OF "status" ON "Signal"
WHEN NEW."status" NOT IN ('received', 'ignored', 'parsed', 'rejected', 'executed', 'error')
BEGIN SELECT RAISE(ABORT, 'Signal.status no válido'); END;

CREATE TRIGGER "AiProposal_action_check_insert"
BEFORE INSERT ON "AiProposal"
WHEN NEW."action" NOT IN ('long', 'short', 'wait')
BEGIN SELECT RAISE(ABORT, 'AiProposal.action no válido'); END;

CREATE TRIGGER "AiProposal_action_check_update"
BEFORE UPDATE OF "action" ON "AiProposal"
WHEN NEW."action" NOT IN ('long', 'short', 'wait')
BEGIN SELECT RAISE(ABORT, 'AiProposal.action no válido'); END;

CREATE TRIGGER "AiProposal_status_check_insert"
BEFORE INSERT ON "AiProposal"
WHEN NEW."status" NOT IN ('wait', 'open', 'entered', 'hit_target', 'hit_stop', 'expired', 'untracked')
BEGIN SELECT RAISE(ABORT, 'AiProposal.status no válido'); END;

CREATE TRIGGER "AiProposal_status_check_update"
BEFORE UPDATE OF "status" ON "AiProposal"
WHEN NEW."status" NOT IN ('wait', 'open', 'entered', 'hit_target', 'hit_stop', 'expired', 'untracked')
BEGIN SELECT RAISE(ABORT, 'AiProposal.status no válido'); END;

CREATE TRIGGER "PriceAlert_direction_check_insert"
BEFORE INSERT ON "PriceAlert"
WHEN NEW."direction" NOT IN ('long', 'short')
BEGIN SELECT RAISE(ABORT, 'PriceAlert.direction no válido'); END;

CREATE TRIGGER "PriceAlert_direction_check_update"
BEFORE UPDATE OF "direction" ON "PriceAlert"
WHEN NEW."direction" NOT IN ('long', 'short')
BEGIN SELECT RAISE(ABORT, 'PriceAlert.direction no válido'); END;

CREATE TRIGGER "PriceAlert_status_check_insert"
BEFORE INSERT ON "PriceAlert"
WHEN NEW."status" NOT IN ('active', 'triggered', 'paused')
BEGIN SELECT RAISE(ABORT, 'PriceAlert.status no válido'); END;

CREATE TRIGGER "PriceAlert_status_check_update"
BEFORE UPDATE OF "status" ON "PriceAlert"
WHEN NEW."status" NOT IN ('active', 'triggered', 'paused')
BEGIN SELECT RAISE(ABORT, 'PriceAlert.status no válido'); END;

CREATE TRIGGER "PriceAlert_amount_check_insert"
BEFORE INSERT ON "PriceAlert"
WHEN (NEW."entry" IS NOT NULL AND NEW."entry" <= 0)
  OR (NEW."takeProfit" IS NOT NULL AND NEW."takeProfit" <= 0)
  OR (NEW."stopLoss" IS NOT NULL AND NEW."stopLoss" <= 0)
BEGIN SELECT RAISE(ABORT, 'PriceAlert precio no válido'); END;

CREATE TRIGGER "PriceAlert_amount_check_update"
BEFORE UPDATE OF "entry", "takeProfit", "stopLoss" ON "PriceAlert"
WHEN (NEW."entry" IS NOT NULL AND NEW."entry" <= 0)
  OR (NEW."takeProfit" IS NOT NULL AND NEW."takeProfit" <= 0)
  OR (NEW."stopLoss" IS NOT NULL AND NEW."stopLoss" <= 0)
BEGIN SELECT RAISE(ABORT, 'PriceAlert precio no válido'); END;

CREATE TRIGGER "Integration_kind_check_insert"
BEFORE INSERT ON "Integration"
WHEN NEW."kind" NOT IN ('tradingview', 'binance', 'bybit', 'ctrader')
BEGIN SELECT RAISE(ABORT, 'Integration.kind no válido'); END;

CREATE TRIGGER "Integration_kind_check_update"
BEFORE UPDATE OF "kind" ON "Integration"
WHEN NEW."kind" NOT IN ('tradingview', 'binance', 'bybit', 'ctrader')
BEGIN SELECT RAISE(ABORT, 'Integration.kind no válido'); END;

CREATE TRIGGER "Integration_status_check_insert"
BEFORE INSERT ON "Integration"
WHEN NEW."status" NOT IN ('disconnected', 'configured', 'connected', 'error')
BEGIN SELECT RAISE(ABORT, 'Integration.status no válido'); END;

CREATE TRIGGER "Integration_status_check_update"
BEFORE UPDATE OF "status" ON "Integration"
WHEN NEW."status" NOT IN ('disconnected', 'configured', 'connected', 'error')
BEGIN SELECT RAISE(ABORT, 'Integration.status no válido'); END;

CREATE TRIGGER "ExecutionSample_mode_check_insert"
BEFORE INSERT ON "ExecutionSample"
WHEN NEW."mode" NOT IN ('live', 'dry') OR NEW."action" NOT IN ('open', 'close')
BEGIN SELECT RAISE(ABORT, 'ExecutionSample.mode o action no válido'); END;

CREATE TRIGGER "ExecutionSample_mode_check_update"
BEFORE UPDATE OF "mode", "action" ON "ExecutionSample"
WHEN NEW."mode" NOT IN ('live', 'dry') OR NEW."action" NOT IN ('open', 'close')
BEGIN SELECT RAISE(ABORT, 'ExecutionSample.mode o action no válido'); END;

CREATE TRIGGER "ExecutionSample_amount_check_insert"
BEFORE INSERT ON "ExecutionSample"
WHEN NEW."volume" < 0 OR NEW."requestedPrice" < 0 OR NEW."filledPrice" < 0
BEGIN SELECT RAISE(ABORT, 'ExecutionSample importe no válido'); END;

CREATE TRIGGER "ExecutionSample_amount_check_update"
BEFORE UPDATE OF "volume", "requestedPrice", "filledPrice" ON "ExecutionSample"
WHEN NEW."volume" < 0 OR NEW."requestedPrice" < 0 OR NEW."filledPrice" < 0
BEGIN SELECT RAISE(ABORT, 'ExecutionSample importe no válido'); END;

CREATE TRIGGER "TradeJournalEntry_side_check_insert"
BEFORE INSERT ON "TradeJournalEntry"
WHEN NEW."side" NOT IN ('long', 'short', '')
BEGIN SELECT RAISE(ABORT, 'TradeJournalEntry.side no válido'); END;

CREATE TRIGGER "TradeJournalEntry_side_check_update"
BEFORE UPDATE OF "side" ON "TradeJournalEntry"
WHEN NEW."side" NOT IN ('long', 'short', '')
BEGIN SELECT RAISE(ABORT, 'TradeJournalEntry.side no válido'); END;

CREATE TRIGGER "TelegramChat_kind_check_insert"
BEFORE INSERT ON "TelegramChat"
WHEN NEW."kind" NOT IN ('canal', 'grupo')
BEGIN SELECT RAISE(ABORT, 'TelegramChat.kind no válido'); END;

CREATE TRIGGER "TelegramChat_kind_check_update"
BEFORE UPDATE OF "kind" ON "TelegramChat"
WHEN NEW."kind" NOT IN ('canal', 'grupo')
BEGIN SELECT RAISE(ABORT, 'TelegramChat.kind no válido'); END;

CREATE TRIGGER "TeamMember_acceptance_check_insert"
BEFORE INSERT ON "TeamMember"
WHEN (NEW."acceptedAt" IS NULL) <> (NEW."userId" IS NULL)
BEGIN SELECT RAISE(ABORT, 'TeamMember aceptación incoherente'); END;

CREATE TRIGGER "TeamMember_acceptance_check_update"
BEFORE UPDATE OF "acceptedAt", "userId" ON "TeamMember"
WHEN (NEW."acceptedAt" IS NULL) <> (NEW."userId" IS NULL)
BEGIN SELECT RAISE(ABORT, 'TeamMember aceptación incoherente'); END;
