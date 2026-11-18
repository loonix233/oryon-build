// Generado desde prisma/migrations/20261117140000_integrity_constraints.
// No editar a mano: vuelve a generarlo si cambia la migración.
module.exports = {
  indexes: [
  "CREATE UNIQUE INDEX IF NOT EXISTS \"LiveOrder_deploymentId_ticket_key\"\nON \"LiveOrder\"(\"deploymentId\", \"ticket\")\nWHERE \"ticket\" <> '';",
  "CREATE UNIQUE INDEX IF NOT EXISTS \"TeamMember_ownerId_userId_key\"\nON \"TeamMember\"(\"ownerId\", \"userId\")\nWHERE \"userId\" IS NOT NULL;"
],
  triggers: [
  [
    "Deployment_status_check_insert",
    "CREATE TRIGGER \"Deployment_status_check_insert\"\nBEFORE INSERT ON \"Deployment\"\nWHEN NEW.\"status\" NOT IN ('stopped', 'running', 'error')\nBEGIN SELECT RAISE(ABORT, 'Deployment.status no válido'); END;"
  ],
  [
    "Deployment_status_check_update",
    "CREATE TRIGGER \"Deployment_status_check_update\"\nBEFORE UPDATE OF \"status\" ON \"Deployment\"\nWHEN NEW.\"status\" NOT IN ('stopped', 'running', 'error')\nBEGIN SELECT RAISE(ABORT, 'Deployment.status no válido'); END;"
  ],
  [
    "Deployment_mode_check_insert",
    "CREATE TRIGGER \"Deployment_mode_check_insert\"\nBEFORE INSERT ON \"Deployment\"\nWHEN NEW.\"mode\" NOT IN ('dry', 'live')\nBEGIN SELECT RAISE(ABORT, 'Deployment.mode no válido'); END;"
  ],
  [
    "Deployment_mode_check_update",
    "CREATE TRIGGER \"Deployment_mode_check_update\"\nBEFORE UPDATE OF \"mode\" ON \"Deployment\"\nWHEN NEW.\"mode\" NOT IN ('dry', 'live')\nBEGIN SELECT RAISE(ABORT, 'Deployment.mode no válido'); END;"
  ],
  [
    "Deployment_risk_check_insert",
    "CREATE TRIGGER \"Deployment_risk_check_insert\"\nBEFORE INSERT ON \"Deployment\"\nWHEN NEW.\"riskPct\" < 0 OR NEW.\"riskPct\" > 100\n  OR NEW.\"maxDailyLossPct\" < 0 OR NEW.\"maxDailyLossPct\" > 100\nBEGIN SELECT RAISE(ABORT, 'Deployment.riskPct fuera de rango'); END;"
  ],
  [
    "Deployment_risk_check_update",
    "CREATE TRIGGER \"Deployment_risk_check_update\"\nBEFORE UPDATE OF \"riskPct\", \"maxDailyLossPct\" ON \"Deployment\"\nWHEN NEW.\"riskPct\" < 0 OR NEW.\"riskPct\" > 100\n  OR NEW.\"maxDailyLossPct\" < 0 OR NEW.\"maxDailyLossPct\" > 100\nBEGIN SELECT RAISE(ABORT, 'Deployment.riskPct fuera de rango'); END;"
  ],
  [
    "LiveOrder_side_check_insert",
    "CREATE TRIGGER \"LiveOrder_side_check_insert\"\nBEFORE INSERT ON \"LiveOrder\"\nWHEN NEW.\"side\" NOT IN ('long', 'short')\nBEGIN SELECT RAISE(ABORT, 'LiveOrder.side no válido'); END;"
  ],
  [
    "LiveOrder_side_check_update",
    "CREATE TRIGGER \"LiveOrder_side_check_update\"\nBEFORE UPDATE OF \"side\" ON \"LiveOrder\"\nWHEN NEW.\"side\" NOT IN ('long', 'short')\nBEGIN SELECT RAISE(ABORT, 'LiveOrder.side no válido'); END;"
  ],
  [
    "LiveOrder_status_check_insert",
    "CREATE TRIGGER \"LiveOrder_status_check_insert\"\nBEFORE INSERT ON \"LiveOrder\"\nWHEN NEW.\"status\" NOT IN ('open', 'closed', 'rejected')\nBEGIN SELECT RAISE(ABORT, 'LiveOrder.status no válido'); END;"
  ],
  [
    "LiveOrder_status_check_update",
    "CREATE TRIGGER \"LiveOrder_status_check_update\"\nBEFORE UPDATE OF \"status\" ON \"LiveOrder\"\nWHEN NEW.\"status\" NOT IN ('open', 'closed', 'rejected')\nBEGIN SELECT RAISE(ABORT, 'LiveOrder.status no válido'); END;"
  ],
  [
    "LiveOrder_amount_check_insert",
    "CREATE TRIGGER \"LiveOrder_amount_check_insert\"\nBEFORE INSERT ON \"LiveOrder\"\nWHEN NEW.\"volume\" <= 0 OR NEW.\"entryPrice\" < 0\nBEGIN SELECT RAISE(ABORT, 'LiveOrder.volume o entryPrice no válido'); END;"
  ],
  [
    "LiveOrder_amount_check_update",
    "CREATE TRIGGER \"LiveOrder_amount_check_update\"\nBEFORE UPDATE OF \"volume\", \"entryPrice\" ON \"LiveOrder\"\nWHEN NEW.\"volume\" <= 0 OR NEW.\"entryPrice\" < 0\nBEGIN SELECT RAISE(ABORT, 'LiveOrder.volume o entryPrice no válido'); END;"
  ],
  [
    "Signal_action_check_insert",
    "CREATE TRIGGER \"Signal_action_check_insert\"\nBEFORE INSERT ON \"Signal\"\nWHEN NEW.\"action\" NOT IN ('open', 'close', 'modify', 'none')\nBEGIN SELECT RAISE(ABORT, 'Signal.action no válido'); END;"
  ],
  [
    "Signal_action_check_update",
    "CREATE TRIGGER \"Signal_action_check_update\"\nBEFORE UPDATE OF \"action\" ON \"Signal\"\nWHEN NEW.\"action\" NOT IN ('open', 'close', 'modify', 'none')\nBEGIN SELECT RAISE(ABORT, 'Signal.action no válido'); END;"
  ],
  [
    "Signal_status_check_insert",
    "CREATE TRIGGER \"Signal_status_check_insert\"\nBEFORE INSERT ON \"Signal\"\nWHEN NEW.\"status\" NOT IN ('received', 'ignored', 'parsed', 'rejected', 'executed', 'error')\nBEGIN SELECT RAISE(ABORT, 'Signal.status no válido'); END;"
  ],
  [
    "Signal_status_check_update",
    "CREATE TRIGGER \"Signal_status_check_update\"\nBEFORE UPDATE OF \"status\" ON \"Signal\"\nWHEN NEW.\"status\" NOT IN ('received', 'ignored', 'parsed', 'rejected', 'executed', 'error')\nBEGIN SELECT RAISE(ABORT, 'Signal.status no válido'); END;"
  ],
  [
    "AiProposal_action_check_insert",
    "CREATE TRIGGER \"AiProposal_action_check_insert\"\nBEFORE INSERT ON \"AiProposal\"\nWHEN NEW.\"action\" NOT IN ('long', 'short', 'wait')\nBEGIN SELECT RAISE(ABORT, 'AiProposal.action no válido'); END;"
  ],
  [
    "AiProposal_action_check_update",
    "CREATE TRIGGER \"AiProposal_action_check_update\"\nBEFORE UPDATE OF \"action\" ON \"AiProposal\"\nWHEN NEW.\"action\" NOT IN ('long', 'short', 'wait')\nBEGIN SELECT RAISE(ABORT, 'AiProposal.action no válido'); END;"
  ],
  [
    "AiProposal_status_check_insert",
    "CREATE TRIGGER \"AiProposal_status_check_insert\"\nBEFORE INSERT ON \"AiProposal\"\nWHEN NEW.\"status\" NOT IN ('wait', 'open', 'entered', 'hit_target', 'hit_stop', 'expired', 'untracked')\nBEGIN SELECT RAISE(ABORT, 'AiProposal.status no válido'); END;"
  ],
  [
    "AiProposal_status_check_update",
    "CREATE TRIGGER \"AiProposal_status_check_update\"\nBEFORE UPDATE OF \"status\" ON \"AiProposal\"\nWHEN NEW.\"status\" NOT IN ('wait', 'open', 'entered', 'hit_target', 'hit_stop', 'expired', 'untracked')\nBEGIN SELECT RAISE(ABORT, 'AiProposal.status no válido'); END;"
  ],
  [
    "PriceAlert_direction_check_insert",
    "CREATE TRIGGER \"PriceAlert_direction_check_insert\"\nBEFORE INSERT ON \"PriceAlert\"\nWHEN NEW.\"direction\" NOT IN ('long', 'short')\nBEGIN SELECT RAISE(ABORT, 'PriceAlert.direction no válido'); END;"
  ],
  [
    "PriceAlert_direction_check_update",
    "CREATE TRIGGER \"PriceAlert_direction_check_update\"\nBEFORE UPDATE OF \"direction\" ON \"PriceAlert\"\nWHEN NEW.\"direction\" NOT IN ('long', 'short')\nBEGIN SELECT RAISE(ABORT, 'PriceAlert.direction no válido'); END;"
  ],
  [
    "PriceAlert_status_check_insert",
    "CREATE TRIGGER \"PriceAlert_status_check_insert\"\nBEFORE INSERT ON \"PriceAlert\"\nWHEN NEW.\"status\" NOT IN ('active', 'triggered', 'paused')\nBEGIN SELECT RAISE(ABORT, 'PriceAlert.status no válido'); END;"
  ],
  [
    "PriceAlert_status_check_update",
    "CREATE TRIGGER \"PriceAlert_status_check_update\"\nBEFORE UPDATE OF \"status\" ON \"PriceAlert\"\nWHEN NEW.\"status\" NOT IN ('active', 'triggered', 'paused')\nBEGIN SELECT RAISE(ABORT, 'PriceAlert.status no válido'); END;"
  ],
  [
    "PriceAlert_amount_check_insert",
    "CREATE TRIGGER \"PriceAlert_amount_check_insert\"\nBEFORE INSERT ON \"PriceAlert\"\nWHEN (NEW.\"entry\" IS NOT NULL AND NEW.\"entry\" <= 0)\n  OR (NEW.\"takeProfit\" IS NOT NULL AND NEW.\"takeProfit\" <= 0)\n  OR (NEW.\"stopLoss\" IS NOT NULL AND NEW.\"stopLoss\" <= 0)\nBEGIN SELECT RAISE(ABORT, 'PriceAlert precio no válido'); END;"
  ],
  [
    "PriceAlert_amount_check_update",
    "CREATE TRIGGER \"PriceAlert_amount_check_update\"\nBEFORE UPDATE OF \"entry\", \"takeProfit\", \"stopLoss\" ON \"PriceAlert\"\nWHEN (NEW.\"entry\" IS NOT NULL AND NEW.\"entry\" <= 0)\n  OR (NEW.\"takeProfit\" IS NOT NULL AND NEW.\"takeProfit\" <= 0)\n  OR (NEW.\"stopLoss\" IS NOT NULL AND NEW.\"stopLoss\" <= 0)\nBEGIN SELECT RAISE(ABORT, 'PriceAlert precio no válido'); END;"
  ],
  [
    "Integration_kind_check_insert",
    "CREATE TRIGGER \"Integration_kind_check_insert\"\nBEFORE INSERT ON \"Integration\"\nWHEN NEW.\"kind\" NOT IN ('tradingview', 'binance', 'bybit', 'ctrader')\nBEGIN SELECT RAISE(ABORT, 'Integration.kind no válido'); END;"
  ],
  [
    "Integration_kind_check_update",
    "CREATE TRIGGER \"Integration_kind_check_update\"\nBEFORE UPDATE OF \"kind\" ON \"Integration\"\nWHEN NEW.\"kind\" NOT IN ('tradingview', 'binance', 'bybit', 'ctrader')\nBEGIN SELECT RAISE(ABORT, 'Integration.kind no válido'); END;"
  ],
  [
    "Integration_status_check_insert",
    "CREATE TRIGGER \"Integration_status_check_insert\"\nBEFORE INSERT ON \"Integration\"\nWHEN NEW.\"status\" NOT IN ('disconnected', 'configured', 'connected', 'error')\nBEGIN SELECT RAISE(ABORT, 'Integration.status no válido'); END;"
  ],
  [
    "Integration_status_check_update",
    "CREATE TRIGGER \"Integration_status_check_update\"\nBEFORE UPDATE OF \"status\" ON \"Integration\"\nWHEN NEW.\"status\" NOT IN ('disconnected', 'configured', 'connected', 'error')\nBEGIN SELECT RAISE(ABORT, 'Integration.status no válido'); END;"
  ],
  [
    "ExecutionSample_mode_check_insert",
    "CREATE TRIGGER \"ExecutionSample_mode_check_insert\"\nBEFORE INSERT ON \"ExecutionSample\"\nWHEN NEW.\"mode\" NOT IN ('live', 'dry') OR NEW.\"action\" NOT IN ('open', 'close')\nBEGIN SELECT RAISE(ABORT, 'ExecutionSample.mode o action no válido'); END;"
  ],
  [
    "ExecutionSample_mode_check_update",
    "CREATE TRIGGER \"ExecutionSample_mode_check_update\"\nBEFORE UPDATE OF \"mode\", \"action\" ON \"ExecutionSample\"\nWHEN NEW.\"mode\" NOT IN ('live', 'dry') OR NEW.\"action\" NOT IN ('open', 'close')\nBEGIN SELECT RAISE(ABORT, 'ExecutionSample.mode o action no válido'); END;"
  ],
  [
    "ExecutionSample_amount_check_insert",
    "CREATE TRIGGER \"ExecutionSample_amount_check_insert\"\nBEFORE INSERT ON \"ExecutionSample\"\nWHEN NEW.\"volume\" < 0 OR NEW.\"requestedPrice\" < 0 OR NEW.\"filledPrice\" < 0\nBEGIN SELECT RAISE(ABORT, 'ExecutionSample importe no válido'); END;"
  ],
  [
    "ExecutionSample_amount_check_update",
    "CREATE TRIGGER \"ExecutionSample_amount_check_update\"\nBEFORE UPDATE OF \"volume\", \"requestedPrice\", \"filledPrice\" ON \"ExecutionSample\"\nWHEN NEW.\"volume\" < 0 OR NEW.\"requestedPrice\" < 0 OR NEW.\"filledPrice\" < 0\nBEGIN SELECT RAISE(ABORT, 'ExecutionSample importe no válido'); END;"
  ],
  [
    "TradeJournalEntry_side_check_insert",
    "CREATE TRIGGER \"TradeJournalEntry_side_check_insert\"\nBEFORE INSERT ON \"TradeJournalEntry\"\nWHEN NEW.\"side\" NOT IN ('long', 'short', '')\nBEGIN SELECT RAISE(ABORT, 'TradeJournalEntry.side no válido'); END;"
  ],
  [
    "TradeJournalEntry_side_check_update",
    "CREATE TRIGGER \"TradeJournalEntry_side_check_update\"\nBEFORE UPDATE OF \"side\" ON \"TradeJournalEntry\"\nWHEN NEW.\"side\" NOT IN ('long', 'short', '')\nBEGIN SELECT RAISE(ABORT, 'TradeJournalEntry.side no válido'); END;"
  ],
  [
    "TelegramChat_kind_check_insert",
    "CREATE TRIGGER \"TelegramChat_kind_check_insert\"\nBEFORE INSERT ON \"TelegramChat\"\nWHEN NEW.\"kind\" NOT IN ('canal', 'grupo')\nBEGIN SELECT RAISE(ABORT, 'TelegramChat.kind no válido'); END;"
  ],
  [
    "TelegramChat_kind_check_update",
    "CREATE TRIGGER \"TelegramChat_kind_check_update\"\nBEFORE UPDATE OF \"kind\" ON \"TelegramChat\"\nWHEN NEW.\"kind\" NOT IN ('canal', 'grupo')\nBEGIN SELECT RAISE(ABORT, 'TelegramChat.kind no válido'); END;"
  ],
  [
    "TeamMember_acceptance_check_insert",
    "CREATE TRIGGER \"TeamMember_acceptance_check_insert\"\nBEFORE INSERT ON \"TeamMember\"\nWHEN (NEW.\"acceptedAt\" IS NULL) <> (NEW.\"userId\" IS NULL)\nBEGIN SELECT RAISE(ABORT, 'TeamMember aceptación incoherente'); END;"
  ],
  [
    "TeamMember_acceptance_check_update",
    "CREATE TRIGGER \"TeamMember_acceptance_check_update\"\nBEFORE UPDATE OF \"acceptedAt\", \"userId\" ON \"TeamMember\"\nWHEN (NEW.\"acceptedAt\" IS NULL) <> (NEW.\"userId\" IS NULL)\nBEGIN SELECT RAISE(ABORT, 'TeamMember aceptación incoherente'); END;"
  ]
],
};
