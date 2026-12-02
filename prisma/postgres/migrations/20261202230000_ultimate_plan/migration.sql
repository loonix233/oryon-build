-- El plan Ultimate ya existe en el código y en Stripe, pero la restricción
-- solo permitía free, pro y team. Se recrea la restricción y se deja NOT VALID
-- para no bloquear el despliegue si hubiera filas antiguas.

ALTER TABLE "Subscription"
  DROP CONSTRAINT IF EXISTS "Subscription_plan_check";

ALTER TABLE "Subscription"
  ADD CONSTRAINT "Subscription_plan_check"
  CHECK ("plan" IN ('free', 'pro', 'team', 'ultimate')) NOT VALID;
