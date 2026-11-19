import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { appOrigin } from "@/lib/email/mailer";
import {
  changeSubscriptionPlan,
  createCheckoutSession,
  stripeCheckoutAvailable,
} from "@/lib/billing/stripe";
import { betaMode, stripeMode } from "@/lib/billing/plans";
import {
  getEffectivePlan,
  recordCheckoutConsent,
  upsertSubscription,
} from "@/lib/billing/subscription";
import { LEGAL_VERSION } from "@/lib/legal/config";
import { limitUserAction } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "billing-checkout",
    10,
    60 * 60_000,
    "Has iniciado demasiados pagos seguidos. Espera un rato.",
  );
  if (limited) return limited;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const payload = body as {
    plan?: unknown;
    acceptTerms?: unknown;
  };
  const plan =
    payload.plan === "team"
      ? "team"
      : payload.plan === "ultimate"
        ? "ultimate"
        : payload.plan === "pro"
          ? "pro"
          : null;
  if (!plan) {
    return Response.json(
      { ok: false, error: "Elige el plan Pro o Equipo." },
      { status: 400 },
    );
  }

  // En beta no se cobra de verdad, pero con claves de prueba sí se puede
  // recorrer el checkout completo: no hay cargo posible y sirve para validar
  // precios, impuestos y el webhook antes de abrir.
  if (betaMode() && stripeMode() !== "test") {
    return Response.json(
      {
        ok: false,
        error: "Oryon está en beta gratuita. Todavía no se cobra.",
      },
      { status: 409 },
    );
  }

  if (payload.acceptTerms !== true) {
    return Response.json(
      {
        ok: false,
        error:
          "Debes aceptar los términos y la política de privacidad antes de pagar.",
      },
      { status: 422 },
    );
  }

  if (!stripeCheckoutAvailable(plan)) {
    return Response.json(
      {
        ok: false,
        error: "El pago todavía no está activo.",
      },
      { status: 409 },
    );
  }

  try {
    const effective = await getEffectivePlan(user.id);

    if (effective.planId === plan) {
      return Response.json(
        { ok: false, error: "Ya tienes ese plan activo." },
        { status: 409 },
      );
    }
    if (effective.planId === "ultimate") {
      return Response.json(
        { ok: false, error: "Ya tienes el plan más alto." },
        { status: 409 },
      );
    }

    // Cambio a un plan superior sin crear otra suscripción: Pro/Equipo → Ultimate
    // o Pro → Equipo.
    const upgradeTo =
      plan === "ultimate" &&
      (effective.planId === "pro" || effective.planId === "team")
        ? "ultimate"
        : plan === "team" && effective.planId === "pro"
          ? "team"
          : null;

    if (upgradeTo) {
      if (!effective.stripeSubscriptionId) {
        return Response.json(
          {
            ok: false,
            error:
              "No encontramos tu suscripción. Escríbenos y lo cambiamos a mano.",
          },
          { status: 409 },
        );
      }
      await recordCheckoutConsent({
        userId: user.id,
        plan: upgradeTo,
        version: LEGAL_VERSION,
      });
      await changeSubscriptionPlan(effective.stripeSubscriptionId, upgradeTo);
      await upsertSubscription({
        userId: user.id,
        plan: upgradeTo,
        status: effective.status,
        stripeCustomerId: effective.stripeCustomerId,
        stripeSubscriptionId: effective.stripeSubscriptionId,
        currentPeriodEnd: effective.currentPeriodEnd,
        cancelAtPeriodEnd: effective.cancelAtPeriodEnd,
      });
      return Response.json({ ok: true, upgraded: true });
    }

    await recordCheckoutConsent({
      userId: user.id,
      plan,
      version: LEGAL_VERSION,
    });
    const url = await createCheckoutSession({
      plan,
      userId: user.id,
      email: user.email,
      customerId: effective.stripeCustomerId || undefined,
      origin: appOrigin(request),
      termsVersion: LEGAL_VERSION,
    });
    return Response.json({ ok: true, url });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "No se pudo iniciar el pago.",
      },
      { status: 502 },
    );
  }
}
