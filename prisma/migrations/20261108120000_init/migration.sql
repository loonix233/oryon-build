-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "passwordHash" TEXT NOT NULL DEFAULT '',
    "emailVerifiedAt" DATETIME,
    "aiBaseUrl" TEXT NOT NULL DEFAULT '',
    "aiApiKey" TEXT NOT NULL DEFAULT '',
    "aiModel" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "runnerTokenHash" TEXT NOT NULL DEFAULT '',
    "pairingCodeHash" TEXT NOT NULL DEFAULT '',
    "pairingExpiresAt" DATETIME,
    "runnerPairedAt" DATETIME
);

-- CreateTable
CREATE TABLE "EmailToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    "usedAt" DATETIME,
    CONSTRAINT "EmailToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Strategy" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Strategy_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StrategyVersion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "strategyId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "definition" JSONB NOT NULL,
    "message" TEXT NOT NULL DEFAULT '',
    "createdBy" TEXT NOT NULL DEFAULT 'user',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StrategyVersion_strategyId_fkey" FOREIGN KEY ("strategyId") REFERENCES "Strategy" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BacktestRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "versionId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'completed',
    "metrics" JSONB NOT NULL,
    "equityCurve" JSONB,
    "dataSource" TEXT NOT NULL DEFAULT 'synthetic',
    "provider" TEXT NOT NULL DEFAULT '',
    "symbol" TEXT NOT NULL DEFAULT '',
    "timeframe" TEXT NOT NULL DEFAULT '',
    "bars" INTEGER NOT NULL,
    "netProfitPct" REAL NOT NULL DEFAULT 0,
    "maxDrawdownPct" REAL NOT NULL DEFAULT 0,
    "totalTrades" INTEGER NOT NULL DEFAULT 0,
    "winRatePct" REAL NOT NULL DEFAULT 0,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    CONSTRAINT "BacktestRun_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "StrategyVersion" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TesterJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "definition" JSONB NOT NULL,
    "params" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "requestedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" DATETIME,
    "finishedAt" DATETIME,
    "lastError" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "TesterJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TesterJob_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "StrategyVersion" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TesterRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "symbol" TEXT NOT NULL DEFAULT '',
    "timeframe" TEXT NOT NULL DEFAULT '',
    "fromDate" DATETIME,
    "toDate" DATETIME,
    "model" TEXT NOT NULL DEFAULT '',
    "currency" TEXT NOT NULL DEFAULT '',
    "initialDeposit" REAL NOT NULL DEFAULT 0,
    "netProfit" REAL NOT NULL DEFAULT 0,
    "netProfitPct" REAL NOT NULL DEFAULT 0,
    "grossProfit" REAL NOT NULL DEFAULT 0,
    "grossLoss" REAL NOT NULL DEFAULT 0,
    "profitFactor" REAL NOT NULL DEFAULT 0,
    "expectedPayoff" REAL NOT NULL DEFAULT 0,
    "recoveryFactor" REAL NOT NULL DEFAULT 0,
    "sharpeRatio" REAL NOT NULL DEFAULT 0,
    "maxDrawdown" REAL NOT NULL DEFAULT 0,
    "maxDrawdownPct" REAL NOT NULL DEFAULT 0,
    "totalTrades" INTEGER NOT NULL DEFAULT 0,
    "profitableTrades" INTEGER NOT NULL DEFAULT 0,
    "winRatePct" REAL NOT NULL DEFAULT 0,
    "historyQuality" REAL NOT NULL DEFAULT 0,
    "bars" INTEGER NOT NULL DEFAULT 0,
    "ticks" INTEGER NOT NULL DEFAULT 0,
    "reportHtml" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TesterRun_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "TesterJob" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Dataset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "symbol" TEXT NOT NULL,
    "market" TEXT NOT NULL,
    "timeframe" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "from" DATETIME NOT NULL,
    "to" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Deployment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'stopped',
    "mode" TEXT NOT NULL DEFAULT 'dry',
    "symbol" TEXT NOT NULL,
    "botName" TEXT NOT NULL DEFAULT '',
    "timeframe" TEXT NOT NULL,
    "magic" INTEGER NOT NULL,
    "riskPct" REAL NOT NULL DEFAULT 1,
    "maxDailyLossPct" REAL NOT NULL DEFAULT 3,
    "allowReal" BOOLEAN NOT NULL DEFAULT false,
    "lastBarTime" DATETIME,
    "lastTickAt" DATETIME,
    "lastError" TEXT NOT NULL DEFAULT '',
    "startedAt" DATETIME,
    "stoppedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Deployment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Deployment_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "StrategyVersion" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DeploymentEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deploymentId" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'info',
    "message" TEXT NOT NULL,
    "data" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeploymentEvent_deploymentId_fkey" FOREIGN KEY ("deploymentId") REFERENCES "Deployment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LiveOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deploymentId" TEXT NOT NULL,
    "ticket" TEXT NOT NULL DEFAULT '',
    "side" TEXT NOT NULL,
    "volume" REAL NOT NULL,
    "entryPrice" REAL NOT NULL,
    "exitPrice" REAL,
    "sl" REAL,
    "tp" REAL,
    "pnl" REAL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "reason" TEXT NOT NULL DEFAULT '',
    "retcode" INTEGER NOT NULL DEFAULT 0,
    "openedBarTime" DATETIME,
    "closedBarTime" DATETIME,
    "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" DATETIME,
    CONSTRAINT "LiveOrder_deploymentId_fkey" FOREIGN KEY ("deploymentId") REFERENCES "Deployment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LiveSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deploymentId" TEXT NOT NULL,
    "equity" REAL NOT NULL,
    "balance" REAL NOT NULL,
    "openPnl" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LiveSnapshot_deploymentId_fkey" FOREIGN KEY ("deploymentId") REFERENCES "Deployment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AiProposal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "versionId" TEXT,
    "strategyName" TEXT NOT NULL DEFAULT '',
    "symbol" TEXT NOT NULL,
    "market" TEXT NOT NULL,
    "timeframe" TEXT NOT NULL,
    "dataSource" TEXT NOT NULL DEFAULT 'real',
    "provider" TEXT NOT NULL DEFAULT '',
    "model" TEXT NOT NULL DEFAULT '',
    "action" TEXT NOT NULL,
    "entry" REAL,
    "stop" REAL,
    "target" REAL,
    "confidence" INTEGER NOT NULL DEFAULT 0,
    "horizon" TEXT NOT NULL DEFAULT '',
    "rationale" TEXT NOT NULL DEFAULT '',
    "invalidation" TEXT NOT NULL DEFAULT '',
    "lastClose" REAL NOT NULL,
    "lastBarTime" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "exitPrice" REAL,
    "exitPct" REAL,
    "enteredAt" DATETIME,
    "resolvedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiProposal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AiProposal_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "StrategyVersion" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CopySignal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "author" TEXT NOT NULL DEFAULT '',
    "url" TEXT NOT NULL,
    "priceUsd" REAL NOT NULL DEFAULT 0,
    "growthPct" REAL NOT NULL DEFAULT 0,
    "monthlyPct" REAL NOT NULL DEFAULT 0,
    "subscribers" INTEGER NOT NULL DEFAULT 0,
    "fundsUsd" REAL NOT NULL DEFAULT 0,
    "balanceUsd" REAL NOT NULL DEFAULT 0,
    "weeks" INTEGER NOT NULL DEFAULT 0,
    "expertsPct" REAL NOT NULL DEFAULT 0,
    "trades" INTEGER NOT NULL DEFAULT 0,
    "winPct" REAL NOT NULL DEFAULT 0,
    "activityPct" REAL NOT NULL DEFAULT 0,
    "profitFactor" REAL NOT NULL DEFAULT 0,
    "payoffUsd" REAL NOT NULL DEFAULT 0,
    "drawdownPct" REAL NOT NULL DEFAULT 0,
    "leverage" TEXT NOT NULL DEFAULT '',
    "realAccount" BOOLEAN NOT NULL DEFAULT false,
    "score" REAL NOT NULL DEFAULT 0,
    "riskLevel" TEXT NOT NULL DEFAULT 'medio',
    "firstSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "CopySignalSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "signalId" TEXT NOT NULL,
    "growthPct" REAL NOT NULL,
    "monthlyPct" REAL NOT NULL,
    "drawdownPct" REAL NOT NULL,
    "subscribers" INTEGER NOT NULL DEFAULT 0,
    "trades" INTEGER NOT NULL DEFAULT 0,
    "capturedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CopySignalSnapshot_signalId_fkey" FOREIGN KEY ("signalId") REFERENCES "CopySignal" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CopyFollow" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "signalId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'watching',
    "copySince" DATETIME,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CopyFollow_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CopyFollow_signalId_fkey" FOREIGN KEY ("signalId") REFERENCES "CopySignal" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MirrorLink" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "allowReal" BOOLEAN NOT NULL DEFAULT false,
    "riskPct" REAL NOT NULL DEFAULT 1,
    "maxPositions" INTEGER NOT NULL DEFAULT 3,
    "maxDailyLossPct" REAL NOT NULL DEFAULT 3,
    "lastTickAt" DATETIME,
    "lastError" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MirrorLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MirrorOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "linkId" TEXT NOT NULL,
    "sourceTicket" TEXT NOT NULL,
    "sourceSymbol" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "volume" REAL NOT NULL,
    "destTicket" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'open',
    "error" TEXT NOT NULL DEFAULT '',
    "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" DATETIME,
    CONSTRAINT "MirrorOrder_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "MirrorLink" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RemoteBot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "versionId" TEXT NOT NULL DEFAULT '',
    "strategyName" TEXT NOT NULL DEFAULT '',
    "symbols" TEXT NOT NULL DEFAULT '[]',
    "riskPct" REAL NOT NULL DEFAULT 3,
    "maxDailyLossPct" REAL NOT NULL DEFAULT 3,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RemoteBot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RunnerInfo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "lastSeenAt" DATETIME,
    "host" TEXT NOT NULL DEFAULT '',
    "account" TEXT NOT NULL DEFAULT '',
    "equity" REAL NOT NULL DEFAULT 0,
    "running" TEXT NOT NULL DEFAULT '[]',
    "lastError" TEXT NOT NULL DEFAULT '',
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RunnerInfo_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RunnerStrategy" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "strategyName" TEXT NOT NULL DEFAULT '',
    "version" INTEGER NOT NULL DEFAULT 1,
    "definition" JSONB NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RunnerStrategy_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TelegramAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "apiId" INTEGER NOT NULL DEFAULT 0,
    "apiHash" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'disconnected',
    "username" TEXT NOT NULL DEFAULT '',
    "lastError" TEXT NOT NULL DEFAULT '',
    "lastSeenAt" DATETIME,
    "mode" TEXT NOT NULL DEFAULT 'user',
    "botId" TEXT NOT NULL DEFAULT '',
    "botUsername" TEXT NOT NULL DEFAULT '',
    "botReadsAll" BOOLEAN NOT NULL DEFAULT false,
    "botOffset" INTEGER NOT NULL DEFAULT 0,
    "signalRetentionDays" INTEGER NOT NULL DEFAULT 7,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "autoExecuteEnabled" BOOLEAN NOT NULL DEFAULT false,
    "autoExecuteMinConfidence" REAL NOT NULL DEFAULT 0.5,
    "autoExecuteRiskPct" REAL NOT NULL DEFAULT 1,
    "autoExecuteMaxPositions" INTEGER NOT NULL DEFAULT 3,
    "autoExecuteAllowReal" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "TelegramAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TelegramSender" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "chatRef" TEXT NOT NULL DEFAULT '',
    "senderId" TEXT NOT NULL DEFAULT '',
    "username" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL DEFAULT '',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TelegramSender_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TelegramChannel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "chatId" TEXT NOT NULL DEFAULT '',
    "title" TEXT NOT NULL DEFAULT '',
    "username" TEXT NOT NULL DEFAULT '',
    "lastMessageId" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastCheckedAt" DATETIME,
    "lastError" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TelegramChannel_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TelegramChat" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "kind" TEXT NOT NULL DEFAULT 'canal',
    "username" TEXT NOT NULL DEFAULT '',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TelegramChat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Signal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "chatId" TEXT NOT NULL DEFAULT '',
    "chatTitle" TEXT NOT NULL DEFAULT '',
    "messageId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL DEFAULT '',
    "senderName" TEXT NOT NULL DEFAULT '',
    "text" TEXT NOT NULL DEFAULT '',
    "hasPhoto" BOOLEAN NOT NULL DEFAULT false,
    "action" TEXT NOT NULL DEFAULT 'none',
    "symbol" TEXT NOT NULL DEFAULT '',
    "side" TEXT NOT NULL DEFAULT '',
    "entry" REAL,
    "sl" REAL,
    "tp" REAL,
    "confidence" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'received',
    "reason" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Signal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_pairingCodeHash_idx" ON "User"("pairingCodeHash");

-- CreateIndex
CREATE INDEX "EmailToken_userId_type_idx" ON "EmailToken"("userId", "type");

-- CreateIndex
CREATE INDEX "EmailToken_expiresAt_idx" ON "EmailToken"("expiresAt");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "Strategy_userId_updatedAt_idx" ON "Strategy"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "StrategyVersion_strategyId_createdAt_idx" ON "StrategyVersion"("strategyId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "StrategyVersion_strategyId_version_key" ON "StrategyVersion"("strategyId", "version");

-- CreateIndex
CREATE INDEX "BacktestRun_versionId_startedAt_idx" ON "BacktestRun"("versionId", "startedAt");

-- CreateIndex
CREATE INDEX "TesterJob_userId_status_requestedAt_idx" ON "TesterJob"("userId", "status", "requestedAt");

-- CreateIndex
CREATE INDEX "TesterJob_versionId_requestedAt_idx" ON "TesterJob"("versionId", "requestedAt");

-- CreateIndex
CREATE UNIQUE INDEX "TesterRun_jobId_key" ON "TesterRun"("jobId");

-- CreateIndex
CREATE UNIQUE INDEX "Dataset_symbol_timeframe_provider_from_to_key" ON "Dataset"("symbol", "timeframe", "provider", "from", "to");

-- CreateIndex
CREATE INDEX "Deployment_userId_status_idx" ON "Deployment"("userId", "status");

-- CreateIndex
CREATE INDEX "Deployment_userId_botName_idx" ON "Deployment"("userId", "botName");

-- CreateIndex
CREATE INDEX "Deployment_status_idx" ON "Deployment"("status");

-- CreateIndex
CREATE INDEX "DeploymentEvent_deploymentId_createdAt_idx" ON "DeploymentEvent"("deploymentId", "createdAt");

-- CreateIndex
CREATE INDEX "LiveOrder_deploymentId_openedAt_idx" ON "LiveOrder"("deploymentId", "openedAt");

-- CreateIndex
CREATE INDEX "LiveOrder_deploymentId_status_idx" ON "LiveOrder"("deploymentId", "status");

-- CreateIndex
CREATE INDEX "LiveSnapshot_deploymentId_createdAt_idx" ON "LiveSnapshot"("deploymentId", "createdAt");

-- CreateIndex
CREATE INDEX "AiProposal_userId_createdAt_idx" ON "AiProposal"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AiProposal_status_createdAt_idx" ON "AiProposal"("status", "createdAt");

-- CreateIndex
CREATE INDEX "CopySignal_score_idx" ON "CopySignal"("score");

-- CreateIndex
CREATE INDEX "CopySignal_monthlyPct_idx" ON "CopySignal"("monthlyPct");

-- CreateIndex
CREATE INDEX "CopySignal_drawdownPct_idx" ON "CopySignal"("drawdownPct");

-- CreateIndex
CREATE INDEX "CopySignalSnapshot_signalId_capturedAt_idx" ON "CopySignalSnapshot"("signalId", "capturedAt");

-- CreateIndex
CREATE INDEX "CopyFollow_userId_status_idx" ON "CopyFollow"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CopyFollow_userId_signalId_key" ON "CopyFollow"("userId", "signalId");

-- CreateIndex
CREATE UNIQUE INDEX "MirrorLink_userId_key" ON "MirrorLink"("userId");

-- CreateIndex
CREATE INDEX "MirrorLink_enabled_idx" ON "MirrorLink"("enabled");

-- CreateIndex
CREATE INDEX "MirrorOrder_linkId_status_idx" ON "MirrorOrder"("linkId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "MirrorOrder_linkId_sourceTicket_key" ON "MirrorOrder"("linkId", "sourceTicket");

-- CreateIndex
CREATE UNIQUE INDEX "RemoteBot_userId_key" ON "RemoteBot"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "RunnerInfo_userId_key" ON "RunnerInfo"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "RunnerStrategy_userId_versionId_key" ON "RunnerStrategy"("userId", "versionId");

-- CreateIndex
CREATE UNIQUE INDEX "TelegramAccount_userId_key" ON "TelegramAccount"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "TelegramSender_userId_chatRef_senderId_key" ON "TelegramSender"("userId", "chatRef", "senderId");

-- CreateIndex
CREATE INDEX "TelegramChannel_userId_enabled_idx" ON "TelegramChannel"("userId", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "TelegramChannel_userId_ref_key" ON "TelegramChannel"("userId", "ref");

-- CreateIndex
CREATE INDEX "TelegramChat_userId_enabled_idx" ON "TelegramChat"("userId", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "TelegramChat_userId_chatId_key" ON "TelegramChat"("userId", "chatId");

-- CreateIndex
CREATE INDEX "Signal_userId_createdAt_idx" ON "Signal"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Signal_userId_chatId_messageId_key" ON "Signal"("userId", "chatId", "messageId");
