import { createHmac, timingSafeEqual } from "node:crypto";
import {
  billingConfigured,
  isPaidPlan,
  stripePriceId,
  type PlanId,
} from "@/lib/billing/plans";

const STRIPE_API = "https://api.stripe.com/v1";
const TOLERANCE_SECONDS = 300;

function secret(): string {
  return process.env.STRIPE_SECRET_KEY?.trim() ?? "";
}

async function stripeRequest(
  path: string,
  init: RequestInit = {},
): Promise<Record<string, unknown>> {
  const key = secret();
  if (!key) throw new Error("Stripe no está configurado.");
  const response = await fetch(`${STRIPE_API}/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => null)) as
    | Record<string, unknown>
    | null;
  if (!response.ok) {
    const detail =
      (body?.error as { message?: string } | undefined)?.message ??
      `Stripe respondió ${response.status}.`;
    throw new Error(detail);
  }
  return body ?? {};
}

export function stripeCheckoutAvailable(plan: PlanId): boolean {
  if (!billingConfigured() || !isPaidPlan(plan)) return false;
  return Boolean(stripePriceId(plan));
}

export async function createCheckoutSession(input: {
  plan: "pro" | "team";
  userId: string;
  email: string;
  customerId?: string;
  origin: string;
  termsVersion?: string;
}): Promise<string> {
  const priceId = stripePriceId(input.plan);
  if (!priceId) {
    throw new Error("Falta el precio de Stripe para este plan.");
  }

  const params = new URLSearchParams();
  params.set("mode", "subscription");
  params.set("line_items[0][price]", priceId);
  params.set("line_items[0][quantity]", "1");
  params.set("client_reference_id", input.userId);
  params.set("metadata[userId]", input.userId);
  params.set("metadata[plan]", input.plan);
  params.set("subscription_data[metadata][userId]", input.userId);
  params.set("subscription_data[metadata][plan]", input.plan);
  if (input.termsVersion) {
    params.set("subscription_data[metadata][termsVersion]", input.termsVersion);
    params.set("metadata[termsVersion]", input.termsVersion);
  }
  // Impuestos y dirección: Stripe Tax calcula el IVA/VAT/GST según el país y
  // la condición fiscal del cliente. El operador debe tener registros activos
  // en Stripe para los países donde venda. `STRIPE_AUTOMATIC_TAX=false` permite
  // desactivarlo en pruebas sin tocar el código.
  if (process.env.STRIPE_AUTOMATIC_TAX !== "false") {
    params.set("automatic_tax[enabled]", "true");
  }
  params.set("billing_address_collection", "required");
  params.set("tax_id_collection[enabled]", "true");
  params.set("locale", "auto");
  params.set(
    "success_url",
    `${input.origin}/precios?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
  );
  params.set("cancel_url", `${input.origin}/precios?checkout=cancel`);
  if (input.customerId) {
    params.set("customer", input.customerId);
    // Con un cliente existente, Stripe Tax necesita actualizar la dirección
    // recogida en Checkout.
    params.set("customer_update[address]", "auto");
    params.set("customer_update[name]", "auto");
  } else if (input.email) {
    params.set("customer_email", input.email);
  }
  params.set("allow_promotion_codes", "true");

  const session = await stripeRequest("checkout/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  const url = session.url;
  if (typeof url !== "string" || !url.startsWith("https://")) {
    throw new Error("Stripe no devolvió una URL de pago válida.");
  }
  return url;
}

/**
 * Cambia el precio de una suscripción existente (Pro → Equipo) sin crear otra.
 * Stripe factura la diferencia prorrateada en el momento.
 */
export async function changeSubscriptionPlan(
  subscriptionId: string,
  plan: "pro" | "team",
): Promise<void> {
  const priceId = stripePriceId(plan);
  if (!priceId) {
    throw new Error("Falta el precio de Stripe para este plan.");
  }

  const subscription = await stripeRequest(`subscriptions/${subscriptionId}`);
  const items = (
    subscription.items as { data?: Array<{ id?: string }> } | undefined
  )?.data;
  const itemId = items?.[0]?.id;
  if (!itemId) {
    throw new Error("La suscripción no tiene ninguna línea de precio.");
  }

  const params = new URLSearchParams();
  params.set("items[0][id]", itemId);
  params.set("items[0][price]", priceId);
  params.set("proration_behavior", "always_invoice");
  params.set("cancel_at_period_end", "false");
  params.set("metadata[plan]", plan);

  await stripeRequest(`subscriptions/${subscriptionId}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
}

export function verifyStripeSignature(
  payload: string,
  signatureHeader: string | null,
  webhookSecret: string,
): boolean {
  if (!signatureHeader || !webhookSecret) return false;

  let timestamp = "";
  const signatures: string[] = [];
  for (const part of signatureHeader.split(",")) {
    const [key, value] = part.split("=");
    if (key === "t") timestamp = value ?? "";
    if (key === "v1" && value) signatures.push(value);
  }
  if (!timestamp || signatures.length === 0) return false;

  const timestampNumber = Number(timestamp);
  if (!Number.isFinite(timestampNumber)) return false;
  if (Math.abs(Date.now() / 1000 - timestampNumber) > TOLERANCE_SECONDS) {
    return false;
  }

  const expected = createHmac("sha256", webhookSecret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");

  const expectedBuffer = Buffer.from(expected, "utf8");
  return signatures.some((signature) => {
    const candidate = Buffer.from(signature, "utf8");
    return (
      candidate.length === expectedBuffer.length &&
      timingSafeEqual(candidate, expectedBuffer)
    );
  });
}

export async function createBillingPortalSession(input: {
  customerId: string;
  returnUrl: string;
}): Promise<string> {
  const params = new URLSearchParams();
  params.set("customer", input.customerId);
  params.set("return_url", input.returnUrl);
  const session = await stripeRequest("billing_portal/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  const url = session.url;
  if (typeof url !== "string" || !url.startsWith("https://")) {
    throw new Error("Stripe no devolvió una URL de portal válida.");
  }
  return url;
}

export async function fetchStripeSubscription(
  subscriptionId: string,
): Promise<{
  id: string;
  status: string;
  currentPeriodEnd: Date | null;
  customerId: string;
  plan: string;
  cancelAtPeriodEnd: boolean;
} | null> {
  try {
    const data = await stripeRequest(`subscriptions/${subscriptionId}`);
    const currentPeriodEnd =
      typeof data.current_period_end === "number"
        ? new Date(data.current_period_end * 1000)
        : null;
    const metadata = (data.metadata ?? {}) as Record<string, unknown>;
    return {
      id: typeof data.id === "string" ? data.id : subscriptionId,
      status: typeof data.status === "string" ? data.status : "active",
      currentPeriodEnd,
      customerId:
        typeof data.customer === "string" ? data.customer : "",
      plan: typeof metadata.plan === "string" ? metadata.plan : "pro",
      cancelAtPeriodEnd: data.cancel_at_period_end === true,
    };
  } catch {
    return null;
  }
}
