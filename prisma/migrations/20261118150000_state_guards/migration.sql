-- Guardas de estado que faltaban en la migración de integridad y refuerzo de
-- la FK de WaitlistEntry para bases de escritorio antiguas.
--
-- SQLite no permite añadir una FOREIGN KEY sin reconstruir la tabla, así que en
-- escritorio se aplica con triggers. Los valores permitidos salen del código:
-- Stripe para Subscription.status y las constantes de cada módulo.

-- DeploymentEvent.level: info | warn | error | trade
CREATE TRIGGER "DeploymentEvent_level_check_insert"
BEFORE INSERT ON "DeploymentEvent"
WHEN NEW."level" NOT IN ('info', 'warn', 'error', 'trade')
BEGIN SELECT RAISE(ABORT, 'DeploymentEvent.level no válido'); END;

CREATE TRIGGER "DeploymentEvent_level_check_update"
BEFORE UPDATE OF "level" ON "DeploymentEvent"
WHEN NEW."level" NOT IN ('info', 'warn', 'error', 'trade')
BEGIN SELECT RAISE(ABORT, 'DeploymentEvent.level no válido'); END;

-- Subscription: plan free | pro | team y los estados que envía Stripe.
CREATE TRIGGER "Subscription_state_check_insert"
BEFORE INSERT ON "Subscription"
WHEN NEW."plan" NOT IN ('free', 'pro', 'team')
  OR NEW."status" NOT IN (
    'active', 'trialing', 'past_due', 'canceled', 'unpaid',
    'incomplete', 'incomplete_expired', 'paused'
  )
BEGIN SELECT RAISE(ABORT, 'Subscription: plan o estado no válido'); END;

CREATE TRIGGER "Subscription_state_check_update"
BEFORE UPDATE OF "plan", "status" ON "Subscription"
WHEN NEW."plan" NOT IN ('free', 'pro', 'team')
  OR NEW."status" NOT IN (
    'active', 'trialing', 'past_due', 'canceled', 'unpaid',
    'incomplete', 'incomplete_expired', 'paused'
  )
BEGIN SELECT RAISE(ABORT, 'Subscription: plan o estado no válido'); END;

-- CopyFollow.status: watching | copied | paused
CREATE TRIGGER "CopyFollow_status_check_insert"
BEFORE INSERT ON "CopyFollow"
WHEN NEW."status" NOT IN ('watching', 'copied', 'paused')
BEGIN SELECT RAISE(ABORT, 'CopyFollow.status no válido'); END;

CREATE TRIGGER "CopyFollow_status_check_update"
BEFORE UPDATE OF "status" ON "CopyFollow"
WHEN NEW."status" NOT IN ('watching', 'copied', 'paused')
BEGIN SELECT RAISE(ABORT, 'CopyFollow.status no válido'); END;

-- StrategyMonitor: frecuencia, hora, día y último resultado.
CREATE TRIGGER "StrategyMonitor_schedule_check_insert"
BEFORE INSERT ON "StrategyMonitor"
WHEN NEW."frequency" NOT IN ('daily', 'weekly')
  OR NEW."hourUtc" < 0 OR NEW."hourUtc" > 23
  OR NEW."weekday" < 1 OR NEW."weekday" > 7
  OR NEW."lastStatus" NOT IN ('pending', 'ok', 'alert', 'error')
BEGIN SELECT RAISE(ABORT, 'StrategyMonitor: programación no válida'); END;

CREATE TRIGGER "StrategyMonitor_schedule_check_update"
BEFORE UPDATE OF "frequency", "hourUtc", "weekday", "lastStatus" ON "StrategyMonitor"
WHEN NEW."frequency" NOT IN ('daily', 'weekly')
  OR NEW."hourUtc" < 0 OR NEW."hourUtc" > 23
  OR NEW."weekday" < 1 OR NEW."weekday" > 7
  OR NEW."lastStatus" NOT IN ('pending', 'ok', 'alert', 'error')
BEGIN SELECT RAISE(ABORT, 'StrategyMonitor: programación no válida'); END;

-- StrategyMonitorRun.status: ok | alert | error
CREATE TRIGGER "StrategyMonitorRun_status_check_insert"
BEFORE INSERT ON "StrategyMonitorRun"
WHEN NEW."status" NOT IN ('ok', 'alert', 'error')
BEGIN SELECT RAISE(ABORT, 'StrategyMonitorRun.status no válido'); END;

CREATE TRIGGER "StrategyMonitorRun_status_check_update"
BEFORE UPDATE OF "status" ON "StrategyMonitorRun"
WHEN NEW."status" NOT IN ('ok', 'alert', 'error')
BEGIN SELECT RAISE(ABORT, 'StrategyMonitorRun.status no válido'); END;

-- TesterJob.status: queued | running | done | error
CREATE TRIGGER "TesterJob_status_check_insert"
BEFORE INSERT ON "TesterJob"
WHEN NEW."status" NOT IN ('queued', 'running', 'done', 'error')
BEGIN SELECT RAISE(ABORT, 'TesterJob.status no válido'); END;

CREATE TRIGGER "TesterJob_status_check_update"
BEFORE UPDATE OF "status" ON "TesterJob"
WHEN NEW."status" NOT IN ('queued', 'running', 'done', 'error')
BEGIN SELECT RAISE(ABORT, 'TesterJob.status no válido'); END;

-- TelegramAccount: estado del login y modo (cuenta personal o bot).
CREATE TRIGGER "TelegramAccount_state_check_insert"
BEFORE INSERT ON "TelegramAccount"
WHEN NEW."status" NOT IN ('disconnected', 'code', 'password', 'connected', 'error')
  OR NEW."mode" NOT IN ('user', 'bot')
BEGIN SELECT RAISE(ABORT, 'TelegramAccount: estado no válido'); END;

CREATE TRIGGER "TelegramAccount_state_check_update"
BEFORE UPDATE OF "status", "mode" ON "TelegramAccount"
WHEN NEW."status" NOT IN ('disconnected', 'code', 'password', 'connected', 'error')
  OR NEW."mode" NOT IN ('user', 'bot')
BEGIN SELECT RAISE(ABORT, 'TelegramAccount: estado no válido'); END;

-- WaitlistEntry.userId debe existir en User (la FK que no llega a bases viejas).
CREATE TRIGGER "WaitlistEntry_user_fk_insert"
BEFORE INSERT ON "WaitlistEntry"
WHEN NEW."userId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "User" WHERE "id" = NEW."userId")
BEGIN SELECT RAISE(ABORT, 'WaitlistEntry.userId no existe'); END;

CREATE TRIGGER "WaitlistEntry_user_fk_update"
BEFORE UPDATE OF "userId" ON "WaitlistEntry"
WHEN NEW."userId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "User" WHERE "id" = NEW."userId")
BEGIN SELECT RAISE(ABORT, 'WaitlistEntry.userId no existe'); END;
