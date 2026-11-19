import { upsertSubscription, subscriptionByStripeId } from "@/lib/billing/subscription";
import {
  fetchStripeSubscription,
  verifyStripeSignature,
} from "@/lib/billing/stripe";
import { logWarn } from "@/lib/observability/logger";

interface StripeObject {
  id?: string;
  object?: string;
  status?: string;
  customer?: string;
  subscription?: string;
  client_reference_id?: string;
  current_period_end?: number;
  cancel_at_period_end?: boolean;
  metadata?: Record<string, string>;
}

/** Plan que viaja en los metadatos de Stripe; cualquier otro valor es Pro. */
function planFromMetadata(value: unknown): "pro" | "team" | "ultimate" {
  return value === "team" || value === "ultimate" ? value : "pro";
}

interface StripeEvent {
  type?: string;
  livemode?: boolean;
  data?: { object?: StripeObject };
}

/** Webhook de Stripe. Público, pero firmado con STRIPE_WEBHOOK_SECRET. */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return Response.json(
      { ok: false, error: "Webhook de Stripe no configurado." },
      { status: 503 },
    );
  }

  const payload = await request.text();
  const signature = request.headers.get("stripe-signature");
  if (!verifyStripeSignature(payload, signature, secret)) {
    return Response.json(
      { ok: false, error: "Firma de Stripe no válida." },
      { status: 400 },
    );
  }

  let event: StripeEvent;
  try {
    event = JSON.parse(payload) as StripeEvent;
  } catch {
    return Response.json(
      { ok: false, error: "Evento no válido." },
      { status: 400 },
    );
  }

  // Mientras las claves sean de prueba, sus eventos no deben activar planes
  // reales en producción. Para pruebas completas, define
  // ORYON_ALLOW_TEST_BILLING=true de forma temporal.
  if (
    process.env.NODE_ENV === "production" &&
    event.livemode === false &&
    process.env.ORYON_ALLOW_TEST_BILLING !== "true"
  ) {
    return Response.json({ ok: true, received: true, ignored: "test-mode" });
  }

  const object = event.data?.object ?? {};

  try {
    if (event.type === "checkout.session.completed") {
      const userId =
        object.metadata?.userId?.trim() ||
        object.client_reference_id?.trim() ||
        "";
      const plan = planFromMetadata(object.metadata?.plan);
      const subscriptionId = object.subscription ?? "";
      if (userId && subscriptionId) {
        const stripeSubscription =
          await fetchStripeSubscription(subscriptionId);
        await upsertSubscription({
          userId,
          plan,
          status: stripeSubscription?.status ?? "active",
          stripeCustomerId:
            stripeSubscription?.customerId ?? object.customer ?? "",
          stripeSubscriptionId: subscriptionId,
          currentPeriodEnd: stripeSubscription?.currentPeriodEnd ?? null,
          cancelAtPeriodEnd: stripeSubscription?.cancelAtPeriodEnd ?? false,
        });
      }
    }

    if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted" ||
      event.type === "invoice.payment_failed"
    ) {
      const stripeSubscriptionId =
        event.type === "invoice.payment_failed"
          ? object.subscription ?? ""
          : object.id ?? object.subscription ?? "";
      const known = stripeSubscriptionId
        ? await subscriptionByStripeId(stripeSubscriptionId)
        : null;
      const userId =
        known?.userId ?? object.metadata?.userId?.trim() ?? "";
      if (userId && stripeSubscriptionId) {
        const plan = planFromMetadata(object.metadata?.plan ?? known?.plan);
        const status =
          event.type === "customer.subscription.deleted"
            ? "canceled"
            : event.type === "invoice.payment_failed"
              ? "past_due"
              : object.status ?? "active";
        await upsertSubscription({
          userId,
          plan,
          status,
          stripeCustomerId: object.customer ?? "",
          stripeSubscriptionId,
          currentPeriodEnd:
            typeof object.current_period_end === "number"
              ? new Date(object.current_period_end * 1000)
              : null,
          cancelAtPeriodEnd: object.cancel_at_period_end === true,
        });
      }
    }
  } catch (error) {
    logWarn("billing/stripe-webhook", {
      type: event.type,
      error: error instanceof Error ? error.message : String(error),
    });
    return Response.json(
      { ok: false, error: "No se pudo procesar el evento." },
      { status: 500 },
    );
  }

  return Response.json({ ok: true, received: true });
}
