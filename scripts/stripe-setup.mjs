/**
 * Crea en Stripe los productos y precios mensuales de Oryon con IVA incluido.
 *
 * Uso:
 *   STRIPE_SECRET_KEY=sk_test_... npm run stripe:setup
 *
 * Es idempotente por `lookup_key`: si el precio ya existe, no lo duplica.
 * No crea el webhook ni el portal; eso se configura en el dashboard.
 */
const key = process.env.STRIPE_SECRET_KEY?.trim();
if (!key) {
  console.error("Falta STRIPE_SECRET_KEY.");
  process.exit(1);
}

const API = "https://api.stripe.com/v1";
const PLANS = [
  {
    id: "pro",
    product: "Oryon Pro",
    monthly: 2900,
    founder: 1900,
    lookupMonthly: "oryon_pro_monthly",
    lookupFounder: "oryon_pro_founder",
  },
  {
    id: "team",
    product: "Oryon Equipo",
    monthly: 7900,
    founder: 5900,
    lookupMonthly: "oryon_team_monthly",
    lookupFounder: "oryon_team_founder",
  },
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
  const list = await stripe("products?limit=100&active=true");
  const existing = list.data?.find(
    (item) => item.metadata?.oryon_plan === plan.id,
  );
  if (existing) return existing;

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

const out = [];
for (const plan of PLANS) {
  const product = await findOrCreateProduct(plan);
  const monthly = await findOrCreatePrice(
    product.id,
    plan.monthly,
    plan.lookupMonthly,
    `${plan.product} mensual`,
  );
  const founder = await findOrCreatePrice(
    product.id,
    plan.founder,
    plan.lookupFounder,
    `${plan.product} fundador`,
  );
  out.push(
    `${plan.id.toUpperCase()}_MONTHLY=${monthly.id}`,
    `${plan.id.toUpperCase()}_FOUNDER=${founder.id}`,
  );
}

console.log("\nPrecios listos. Añade esto a tu entorno:\n");
for (const line of out) {
  const [name, value] = line.split("=");
  console.log(`STRIPE_PRICE_${name}=${value}`);
}
console.log(
  "\nRecuerda configurar el webhook, el portal de cliente y Stripe Tax en el dashboard.",
);
