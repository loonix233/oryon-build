/**
 * Configura Stripe para Oryon: localiza (o crea) los precios mensuales y el
 * webhook, y deja listas las variables para Vercel.
 *
 * Uso:
 *   STRIPE_SECRET_KEY=sk_test_... npm run stripe:setup
 *
 * Si los productos ya existen en Stripe, se pueden indicar sus IDs y el script
 * trabaja sobre ellos en vez de crear unos nuevos:
 *
 *   STRIPE_PRODUCT_PRO=prod_...
 *   STRIPE_PRODUCT_TEAM=prod_...
 *   STRIPE_PRODUCT_ULTIMATE=prod_...
 *
 * Idempotente: primero busca por `lookup_key`, luego por importe (10, 20 y 30 €)
 * y solo crea si no existe nada válido.
 */
const key = process.env.STRIPE_SECRET_KEY?.trim();
if (!key) {
  console.error("Falta STRIPE_SECRET_KEY (sk_test_... o sk_live_...).");
  process.exit(1);
}

const APP_URL = (
  process.env.ORYON_APP_URL?.trim() ||
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  "https://oryonai.es"
).replace(/\/+$/, "");

const API = "https://api.stripe.com/v1";
const PLANS = [
  {
    id: "pro",
    product: "Oryon Pro",
    amount: 1000,
    currency: "eur",
    lookup: "oryon_pro_monthly",
    productId: process.env.STRIPE_PRODUCT_PRO?.trim() || "",
  },
  {
    id: "team",
    product: "Oryon Team",
    amount: 2000,
    currency: "eur",
    lookup: "oryon_team_monthly",
    productId: process.env.STRIPE_PRODUCT_TEAM?.trim() || "",
  },
  {
    id: "ultimate",
    product: "Oryon Ultimate",
    amount: 3000,
    currency: "eur",
    lookup: "oryon_ultimate_eur_monthly",
    productId: process.env.STRIPE_PRODUCT_ULTIMATE?.trim() || "",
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
    headers: { Authorization: `Bearer ${key}`, ...(init.headers ?? {}) },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      body?.error?.message ?? `Stripe respondió ${response.status}.`,
    );
  }
  return body;
}

async function allProducts() {
  const out = [];
  let startingAfter = "";
  for (let page = 0; page < 5; page += 1) {
    const query = new URLSearchParams({ limit: "100", active: "true" });
    if (startingAfter) query.set("starting_after", startingAfter);
    const list = await stripe(`products?${query}`);
    out.push(...(list.data ?? []));
    if (!list.has_more) break;
    startingAfter = list.data?.at(-1)?.id ?? "";
    if (!startingAfter) break;
  }
  return out;
}

async function allPrices(productId) {
  const out = [];
  let startingAfter = "";
  for (let page = 0; page < 5; page += 1) {
    const query = new URLSearchParams({
      limit: "100",
      active: "true",
      product: productId,
    });
    if (startingAfter) query.set("starting_after", startingAfter);
    const list = await stripe(`prices?${query}`);
    out.push(...(list.data ?? []));
    if (!list.has_more) break;
    startingAfter = list.data?.at(-1)?.id ?? "";
    if (!startingAfter) break;
  }
  return out;
}

async function findOrCreateProduct(plan, products) {
  if (plan.productId) {
    // Producto indicado a mano: se valida que exista y esté activo.
    const existing = await stripe(`products/${plan.productId}`);
    if (!existing || existing.deleted) {
      throw new Error(`El producto ${plan.productId} de ${plan.product} no existe.`);
    }
    return existing;
  }

  const byMeta = products.find((item) => item.metadata?.oryon_plan === plan.id);
  if (byMeta) return byMeta;
  const byName = products.find(
    (item) => item.name?.toLowerCase() === plan.product.toLowerCase(),
  );
  if (byName) return byName;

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

function isMonthlyPrice(price, amount, currency) {
  return (
    price.currency === currency &&
    price.unit_amount === amount &&
    price.recurring?.interval === "month" &&
    // Con Stripe Tax activo, el precio debe declarar si el IVA va incluido.
    // Un precio "unspecified" no vale para el checkout automático.
    price.tax_behavior === "inclusive"
  );
}

async function findOrCreatePrice(productId, plan) {
  const prices = await allPrices(productId);

  const byLookup = prices.find((price) => price.lookup_key === plan.lookup);
  if (byLookup) {
    if (byLookup.unit_amount !== plan.amount) {
      const symbol = plan.currency === "usd" ? "$" : "€";
      console.warn(
        `AVISO: ${plan.lookup} existe a ${byLookup.unit_amount / 100} ${symbol}, no ${plan.amount / 100} ${symbol}.`,
      );
    }
    return { price: byLookup, created: false };
  }

  const byAmount = prices.find((price) =>
    isMonthlyPrice(price, plan.amount, plan.currency),
  );
  if (byAmount) {
    // Se le pone el lookup_key para que el siguiente arranque sea estable.
    try {
      const updated = await stripe(`prices/${byAmount.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ lookup_key: plan.lookup }).toString(),
      });
      return { price: updated, created: false };
    } catch {
      return { price: byAmount, created: false };
    }
  }

  const params = new URLSearchParams();
  params.set("product", productId);
  params.set("currency", plan.currency);
  params.set("unit_amount", String(plan.amount));
  params.set("nickname", `${plan.product} mensual`);
  params.set("lookup_key", plan.lookup);
  params.set("tax_behavior", "inclusive");
  params.set("recurring[interval]", "month");
  params.set("metadata[oryon_plan]", plan.lookup);
  const created = await stripe("prices", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  return { price: created, created: true };
}

async function findOrCreateWebhook() {
  const url = `${APP_URL}/api/billing/webhook`;
  const list = await stripe("webhook_endpoints?limit=100");
  const existing = (list.data ?? []).find((item) => item.url === url);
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

const account = await stripe("account");
console.log(
  `Cuenta Stripe: ${account.id} · ${account.business_profile?.name ?? account.email ?? ""} · modo ${key.startsWith("sk_live_") ? "LIVE" : "TEST"}`,
);

const products = await allProducts();
const out = [];
for (const plan of PLANS) {
  const product = await findOrCreateProduct(plan, products);
  const { price, created } = await findOrCreatePrice(product.id, plan);
  const symbol = plan.currency === "usd" ? "$" : "€";
  console.log(
    `${plan.product}: ${price.id} · ${(price.unit_amount ?? 0) / 100} ${symbol}/mes${created ? " (creado)" : ""}`,
  );
  out.push(`STRIPE_PRICE_${plan.id.toUpperCase()}_MONTHLY=${price.id}`);
}

const { webhook, created } = await findOrCreateWebhook();
console.log(
  `Webhook: ${webhook.url} (${created ? "creado" : "ya existía"})`,
);

console.log("\nVariables para Vercel:\n");
for (const line of out) console.log(line);
console.log("STRIPE_SECRET_KEY=(la clave que has usado; añádela a Vercel)");
if (webhook.secret) {
  console.log(`STRIPE_WEBHOOK_SECRET=${webhook.secret}`);
} else {
  console.log(
    "STRIPE_WEBHOOK_SECRET=(no disponible: el webhook ya existía; copia el secreto desde el dashboard de Stripe)",
  );
}
console.log("\nRecuerda: ORYON_BETA_MODE=0 para que el checkout deje de estar bloqueado.");
