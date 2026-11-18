-- Guardas de estado que faltaban en la migración de integridad.
--
-- Se añaden como NOT VALID: Postgres las aplica a las filas nuevas sin
-- bloquear el despliegue si alguna fila antigua no cumple. Los valores salen
-- del código: Stripe para Subscription.status y las constantes de cada módulo.

ALTER TABLE "DeploymentEvent"
  ADD CONSTRAINT "DeploymentEvent_level_check"
  CHECK ("level" IN ('info', 'warn', 'error', 'trade')) NOT VALID;

ALTER TABLE "Subscription"
  ADD CONSTRAINT "Subscription_plan_check"
  CHECK ("plan" IN ('free', 'pro', 'team')) NOT VALID;

ALTER TABLE "Subscription"
  ADD CONSTRAINT "Subscription_status_check"
  CHECK (
    "status" IN (
      'active', 'trialing', 'past_due', 'canceled', 'unpaid',
      'incomplete', 'incomplete_expired', 'paused'
    )
  ) NOT VALID;

ALTER TABLE "CopyFollow"
  ADD CONSTRAINT "CopyFollow_status_check"
  CHECK ("status" IN ('watching', 'copied', 'paused')) NOT VALID;

ALTER TABLE "StrategyMonitor"
  ADD CONSTRAINT "StrategyMonitor_schedule_check"
  CHECK (
    "frequency" IN ('daily', 'weekly')
    AND "hourUtc" BETWEEN 0 AND 23
    AND "weekday" BETWEEN 1 AND 7
    AND "lastStatus" IN ('pending', 'ok', 'alert', 'error')
  ) NOT VALID;

ALTER TABLE "StrategyMonitorRun"
  ADD CONSTRAINT "StrategyMonitorRun_status_check"
  CHECK ("status" IN ('ok', 'alert', 'error')) NOT VALID;

ALTER TABLE "TesterJob"
  ADD CONSTRAINT "TesterJob_status_check"
  CHECK ("status" IN ('queued', 'running', 'done', 'error')) NOT VALID;

ALTER TABLE "TelegramAccount"
  ADD CONSTRAINT "TelegramAccount_state_check"
  CHECK (
    "status" IN ('disconnected', 'code', 'password', 'connected', 'error')
    AND "mode" IN ('user', 'bot')
  ) NOT VALID;
