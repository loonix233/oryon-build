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
    name: "Free",
    tagline: "Para probar el motor y construir tus primeras estrategias.",
    priceMonthly: 0,
    limits: {
      strategies: 3,
      deployments: 2,
      backtestsPerMonth: 15,
      portfolioPerMonth: 5,
      aiCallsPerMonth: 10,
    },
    features: [
      "Web: laboratorio, biblioteca y avisos",
      "App de escritorio incluida",
      "3 estrategias guardadas",
      "2 despliegues en demo",
      "15 backtests al día",
      "5 carteras al día",
      "10 llamadas de IA al día",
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
      strategies: 30,
      deployments: 20,
      backtestsPerMonth: 1_200,
      portfolioPerMonth: 100,
      aiCallsPerMonth: 600,
    },
    features: [
      "Descargar la app de escritorio",
      "Ejecución en cuenta real",
      "Telegram con ejecución automática",
      "Monitor de estrategias",
      "30 estrategias y 20 despliegues",
      "1.200 backtests al mes",
      "600 llamadas de IA al mes",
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
    name: "Team",
    tagline: "Para mesas pequeñas que comparten método y capital.",
    priceMonthly: 20,
    limits: {
      strategies: 90,
      deployments: 50,
      backtestsPerMonth: 2_400,
      portfolioPerMonth: 500,
      aiCallsPerMonth: 1_200,
    },
    features: [
      "Todo lo de Pro",
      "3 cuentas: tú y 2 invitados",
      "90 estrategias y 50 despliegues",
      "2.400 backtests al mes",
      "1.200 llamadas de IA al mes",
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
    priceMonthly: 30,
    currency: "EUR",
    // Los topes no se aplican: `unlimited` hace que las cuotas no bloqueen.
    limits: {
      strategies: 0,
      deployments: 0,
      backtestsPerMonth: 0,
      portfolioPerMonth: 0,
      aiCallsPerMonth: 0,
    },
    features: [
      "Todo lo de Team, sin límites",
      "Estrategias, backtests, carteras e IA ilimitados",
      "Ejecución real, copy, Telegram, monitores y bot",
      "2 cuentas: tú y 1 invitado",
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

export function quotaLabel(
  key: keyof PlanLimits,
  period: "day" | "month" = "day",
): string {
  const today = period === "day";
  switch (key) {
    case "strategies":
      return "estrategias guardadas";
    case "deployments":
      return "despliegues";
    case "backtestsPerMonth":
      return today ? "backtests hoy" : "backtests este mes";
    case "portfolioPerMonth":
      return today ? "carteras hoy" : "carteras este mes";
    case "aiCallsPerMonth":
      return today ? "llamadas de IA hoy" : "llamadas de IA este mes";
  }
}
