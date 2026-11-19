export type PlanId = "free" | "pro" | "team" | "ultimate";

/** Secciones que desbloquea un plan de pago. */
export type PlanFeature =
  | "app"
  | "real-execution"
  | "copy"
  | "telegram"
  | "monitors"
  | "bot"
  | "integrations"
  | "export"
  | "team";

export interface PlanLimits {
  strategies: number;
  deployments: number;
  backtestsPerMonth: number;
  portfolioPerMonth: number;
  aiCallsPerMonth: number;
}

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  priceMonthly: number;
  /** Moneda que se muestra en la web y se usa si el precio se crea al vuelo. */
  currency?: "EUR" | "USD";
  limits: PlanLimits;
  features: string[];
  entitlements: PlanFeature[];
  /** Sin topes: las cuotas de plan no bloquean. */
  unlimited?: boolean;
  highlighted?: boolean;
}

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Gratis",
    tagline: "Para probar el motor y construir tus primeras estrategias.",
    priceMonthly: 0,
    limits: {
      strategies: 3,
      deployments: 2,
      backtestsPerMonth: 30,
      portfolioPerMonth: 5,
      aiCallsPerMonth: 20,
    },
    features: [
      "Web: laboratorio, biblioteca y avisos",
      "App de escritorio (1 backtest y 1 IA al día)",
      "3 estrategias guardadas",
      "2 despliegues en demo",
      "30 backtests al mes",
      "5 carteras al mes",
      "20 llamadas de IA al mes",
      "Avisos de precio (3 activos)",
    ],
    entitlements: [],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "Para operar en real, automatizar y escalar.",
    priceMonthly: 10,
    limits: {
      strategies: 25,
      deployments: 10,
      backtestsPerMonth: 1_000,
      portfolioPerMonth: 100,
      aiCallsPerMonth: 500,
    },
    features: [
      "Descargar la app de escritorio",
      "Ejecución en cuenta real",
      "Telegram con ejecución automática",
      "Monitor de estrategias",
      "25 estrategias y 10 despliegues",
      "1.000 backtests al mes",
      "500 llamadas de IA al mes",
      "Exportar e importar todo",
      "Soporte por correo",
    ],
    entitlements: [
      "app",
      "real-execution",
      "copy",
      "telegram",
      "monitors",
      "bot",
      "integrations",
      "export",
    ],
  },
  {
    id: "team",
    name: "Equipo",
    tagline: "Para mesas pequeñas que comparten método y capital.",
    priceMonthly: 20,
    limits: {
      strategies: 100,
      deployments: 50,
      backtestsPerMonth: 5_000,
      portfolioPerMonth: 500,
      aiCallsPerMonth: 2_000,
    },
    features: [
      "Todo lo de Pro",
      "3 cuentas: tú y 2 invitados",
      "100 estrategias y 50 despliegues",
      "5.000 backtests al mes",
      "2.000 llamadas de IA al mes",
      "Soporte prioritario",
    ],
    entitlements: [
      "app",
      "real-execution",
      "copy",
      "telegram",
      "monitors",
      "bot",
      "integrations",
      "export",
      "team",
    ],
  },
  {
    id: "ultimate",
    name: "Ultimate",
    tagline: "Todo Oryon, sin límites y con el equipo incluido.",
    priceMonthly: 25,
    currency: "USD",
    // Los topes no se aplican: `unlimited` hace que las cuotas no bloqueen.
    limits: {
      strategies: 0,
      deployments: 0,
      backtestsPerMonth: 0,
      portfolioPerMonth: 0,
      aiCallsPerMonth: 0,
    },
    features: [
      "Todo lo de Equipo, sin límites",
      "Estrategias, backtests, carteras e IA ilimitados",
      "Ejecución real, copy, Telegram, monitores y bot",
      "3 cuentas: tú y 2 invitados",
      "Exportar e importar todo",
      "Soporte prioritario",
    ],
    entitlements: [
      "app",
      "real-execution",
      "copy",
      "telegram",
      "monitors",
      "bot",
      "integrations",
      "export",
      "team",
    ],
    unlimited: true,
    highlighted: true,
  },
];

export function planById(id: string): Plan {
  return PLANS.find((plan) => plan.id === id) ?? PLANS[0];
}

export function isPaidPlan(id: string): id is "pro" | "team" | "ultimate" {
  return id === "pro" || id === "team" || id === "ultimate";
}

export function stripePriceId(plan: Exclude<PlanId, "free">): string | null {
  const key = `STRIPE_PRICE_${plan.toUpperCase()}_MONTHLY`;
  return process.env[key]?.trim() || null;
}

/** Ultimate se puede cobrar con precio fijo si no hay ID configurado. */
export function priceAtCheckout(plan: Exclude<PlanId, "free">): boolean {
  return Boolean(stripePriceId(plan)) || plan === "ultimate";
}

/** Beta gratuita: bloquea cobros aunque haya claves de Stripe. */
export function betaMode(): boolean {
  return /^(1|true|yes)$/i.test(process.env.ORYON_BETA_MODE?.trim() ?? "");
}

export function billingConfigured(): boolean {
  if (betaMode()) return false;
  // Ultimate puede crear su precio al vuelo; Pro y Equipo necesitan su ID.
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

/** Modo de la clave de Stripe, sin exponerla en el cliente. */
export function stripeMode(): "live" | "test" | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
  if (key.startsWith("sk_live_")) return "live";
  if (key.startsWith("sk_test_")) return "test";
  return null;
}

export function quotaLabel(key: keyof PlanLimits): string {
  switch (key) {
    case "strategies":
      return "estrategias guardadas";
    case "deployments":
      return "despliegues";
    case "backtestsPerMonth":
      return "backtests este mes";
    case "portfolioPerMonth":
      return "carteras este mes";
    case "aiCallsPerMonth":
      return "llamadas de IA este mes";
  }
}
