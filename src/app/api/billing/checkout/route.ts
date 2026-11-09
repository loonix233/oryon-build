import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { appOrigin } from "@/lib/email/mailer";
import {
  createCheckoutSession,
  stripeCheckoutAvailable,
} from "@/lib/billing/stripe";
import { betaMode, stripePriceId } from "@/lib/billing/plans";
import {
  getEffectivePlan,
  recordCheckoutConsent,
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
    founder?: unknown;
    acceptTerms?: unknown;
  };
  const plan = payload.plan === "team" ? "team" : payload.plan === "pro" ? "pro" : null;
  const founderRequested = payload.founder === true;
  const founder =
    founderRequested && Boolean(stripePriceId(plan ?? "pro", true));

  if (!plan) {
    return Response.json(
      { ok: false, error: "Elige el plan Pro o Equipo." },
      { status: 400 },
    );
  }

  if (betaMode()) {
    return Response.json(
      {
        ok: false,
        waitlist: true,
        error:
          "Oryon está en beta gratuita. Todavía no se cobra; apúntate a la lista y te avisaremos cuando abramos plazas.",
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

  if (!stripeCheckoutAvailable(plan, founder)) {
    return Response.json(
      {
        ok: false,
        waitlist: true,
        error:
          "El pago todavía no está activo. Apúntate a la lista y te avisamos cuando abramos plazas.",
      },
      { status: 409 },
    );
  }

  try {
    const effective = await getEffectivePlan(user.id);
    if (effective.planId !== "free") {
      return Response.json(
        {
          ok: false,
          error:
            "Ya tienes un plan activo. Gestiona el cambio o la cancelación desde el portal de suscripción.",
        },
        { status: 409 },
      );
    }
    await recordCheckoutConsent({
      userId: user.id,
      plan,
      version: LEGAL_VERSION,
    });
    const url = await createCheckoutSession({
      plan,
      founder,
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
        waitlist: true,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo iniciar el pago.",
      },
      { status: 502 },
    );
  }
}
