import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { appOrigin } from "@/lib/email/mailer";
import { createBillingPortalSession } from "@/lib/billing/stripe";
import { getEffectivePlan } from "@/lib/billing/subscription";
import { limitUserAction } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "billing-portal",
    10,
    60 * 60_000,
    "Has abierto el portal demasiadas veces. Espera un rato.",
  );
  if (limited) return limited;

  try {
    const effective = await getEffectivePlan(user.id);
    if (!effective.stripeCustomerId) {
      return Response.json(
        {
          ok: false,
          error:
            "Todavía no hay una suscripción de Stripe asociada a esta cuenta.",
        },
        { status: 409 },
      );
    }
    const url = await createBillingPortalSession({
      customerId: effective.stripeCustomerId,
      returnUrl: `${appOrigin(request)}/precios`,
    });
    return Response.json({ ok: true, url });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo abrir el portal de suscripción.",
      },
      { status: 502 },
    );
  }
}
