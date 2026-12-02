-- El plan Ultimate ya existe en el código y en Stripe, pero las guardas de
-- integridad solo permitían free, pro y team. Se recrean los triggers para
-- aceptar Ultimate sin tocar el resto de estados.

DROP TRIGGER IF EXISTS "Subscription_state_check_insert";
DROP TRIGGER IF EXISTS "Subscription_state_check_update";

CREATE TRIGGER "Subscription_state_check_insert"
BEFORE INSERT ON "Subscription"
WHEN NEW."plan" NOT IN ('free', 'pro', 'team', 'ultimate')
  OR NEW."status" NOT IN (
    'active', 'trialing', 'past_due', 'canceled', 'unpaid',
    'incomplete', 'incomplete_expired', 'paused'
  )
BEGIN SELECT RAISE(ABORT, 'Subscription: plan o estado no válido'); END;

CREATE TRIGGER "Subscription_state_check_update"
BEFORE UPDATE OF "plan", "status" ON "Subscription"
WHEN NEW."plan" NOT IN ('free', 'pro', 'team', 'ultimate')
  OR NEW."status" NOT IN (
    'active', 'trialing', 'past_due', 'canceled', 'unpaid',
    'incomplete', 'incomplete_expired', 'paused'
  )
BEGIN SELECT RAISE(ABORT, 'Subscription: plan o estado no válido'); END;
