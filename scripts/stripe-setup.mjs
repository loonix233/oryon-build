/**
 * Configura Stripe para Oryon: productos, precios mensuales y webhook.
 *
 * Uso:
 *   STRIPE_SECRET_KEY=sk_test_... npm run stripe:setup
 *
 * Es idempotente: si el producto, el precio o el webhook ya existen, no los
 * duplica. Al terminar imprime las variables que hay que copiar a Vercel.
 */
const key = process.env.STRIPE_SECRET_KEY?.trim();
if (!key) {
  console.error("Falta STRIPE_SECRET_KEY (sk_test_... o sk_live_...).");
  process.exit(1);
}

const APP_URL = (
  process.env.ORYON_APP_URL?.trim() ||
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  "https://oryon-six.vercel.app"
).replace(/\/+$/, "");

const API = "https://api.stripe.com/v1";
const PLANS = [
  {
    id: "pro",
    product: "Oryon Pro",
    monthly: 1000,
    lookupMonthly: "oryon_pro_monthly",
  },
  {
    id: "team",
    product: "Oryon Equipo",
    monthly: 2000,
    lookupMonthly: "oryon_team_monthly",
  },
];

const EVENTS = [
  "checkout.session.completed",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
];

async function stripe(path, init = {}) {
  const response = await fetch(`${API}/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      ...(init.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      body?.error?.message ?? `Stripe respondió ${response.status}.`,
    );
  }
  return body;
}

async function findOrCreateProduct(plan) {
  // Stripe no filtra por metadata en la API: se pagina y se compara.
  let startingAfter = "";
  for (let page = 0; page < 5; page += 1) {
    const query = new URLSearchParams({ limit: "100", active: "true" });
    if (startingAfter) query.set("starting_after", startingAfter);
    const list = await stripe(`products?${query.toString()}`);
    const existing = list.data?.find(
      (item) => item.metadata?.oryon_plan === plan.id,
    );
    if (existing) return existing;
    if (!list.has_more) break;
    startingAfter = list.data?.[list.data.length - 1]?.id ?? "";
    if (!startingAfter) break;
  }

  const params = new URLSearchParams();
  params.set("name", plan.product);
  params.set("description", "Suscripción mensual de Oryon");
  params.set("metadata[oryon_plan]", plan.id);
  return stripe("products", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
}

async function findOrCreatePrice(productId, amount, lookupKey, nickname) {
  const existing = await stripe(
    `prices?active=true&limit=100&product=${encodeURIComponent(productId)}`,
  );
  const found = existing.data?.find((price) => price.lookup_key === lookupKey);
  if (found) {
    if (found.unit_amount !== amount) {
      console.warn(
        `AVISO: ${lookupKey} existe con ${found.unit_amount} céntimos, no ${amount}. Se usa el existente.`,
      );
    }
    if (found.tax_behavior && found.tax_behavior !== "inclusive") {
      console.warn(
        `AVISO: ${lookupKey} existe pero su tax_behavior es ${found.tax_behavior}, no inclusive.`,
      );
    }
    return found;
  }

  const params = new URLSearchParams();
  params.set("product", productId);
  params.set("currency", "eur");
  params.set("unit_amount", String(amount));
  params.set("nickname", nickname);
  params.set("lookup_key", lookupKey);
  params.set("tax_behavior", "inclusive");
  params.set("recurring[interval]", "month");
  params.set("metadata[oryon_plan]", lookupKey);
  return stripe("prices", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
}

async function findOrCreateWebhook() {
  const url = `${APP_URL}/api/billing/webhook`;
  const list = await stripe("webhook_endpoints?limit=100");
  const existing = list.data?.find((item) => item.url === url);
  if (existing) return { webhook: existing, created: false };

  const params = new URLSearchParams();
  params.set("url", url);
  params.set("description", "Oryon billing");
  for (const event of EVENTS) params.append("enabled_events[]", event);
  const webhook = await stripe("webhook_endpoints", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  return { webhook, created: true };
}

const out = [];
for (const plan of PLANS) {
  const product = await findOrCreateProduct(plan);
  const monthly = await findOrCreatePrice(
    product.id,
    plan.monthly,
    plan.lookupMonthly,
    `${plan.product} mensual`,
  );
  out.push(
    `STRIPE_PRICE_${plan.id.toUpperCase()}_MONTHLY=${monthly.id}`,
  );
}

const { webhook, created } = await findOrCreateWebhook();
const secret =
  webhook.secret ??
  "(el secreto solo se muestra al crear el webhook; bórralo y vuelve a crearlo si lo perdiste)";

console.log("\nConfiguración lista. Copia esto al entorno:\n");
for (const line of out) console.log(line);
console.log(`STRIPE_WEBHOOK_SECRET=${secret}`);
console.log(`\nWebhook: ${APP_URL}/api/billing/webhook (${created ? "creado" : "ya existía"})`);
console.log(
  "Eventos: " + EVENTS.join(", "),
);
console.log(
  "\nFalta activar el portal de cliente y Stripe Tax en el dashboard de Stripe.",
);
