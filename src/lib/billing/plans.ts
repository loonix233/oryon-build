export type PlanId = "free" | "pro" | "team";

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
  founderPriceMonthly: number | null;
  limits: PlanLimits;
  features: string[];
  entitlements: PlanFeature[];
  highlighted?: boolean;
}

export const FOUNDER_SLOTS = 100;

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Gratis",
    tagline: "Para probar el motor y construir tus primeras estrategias.",
    priceMonthly: 0,
    founderPriceMonthly: null,
    limits: {
      strategies: 3,
      deployments: 2,
      backtestsPerMonth: 30,
      portfolioPerMonth: 5,
      aiCallsPerMonth: 20,
    },
    features: [
      "Laboratorio y biblioteca web (sin app)",
      "3 estrategias guardadas",
      "2 despliegues en demo",
      "30 backtests al mes",
      "5 carteras al mes",
      "20 llamadas de IA al mes",
      "Laboratorio, biblioteca y demo",
      "Avisos de precio (3 activos)",
    ],
    entitlements: [],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "Para operar en real, automatizar y escalar.",
    priceMonthly: 10,
    founderPriceMonthly: 7,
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
      "Copy trading y piloto automático",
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
    highlighted: true,
  },
  {
    id: "team",
    name: "Equipo",
    tagline: "Para mesas pequeñas que comparten método y capital.",
    priceMonthly: 20,
    founderPriceMonthly: 14,
    limits: {
      strategies: 100,
      deployments: 50,
      backtestsPerMonth: 5_000,
      portfolioPerMonth: 500,
      aiCallsPerMonth: 2_000,
    },
    features: [
      "Todo lo de Pro",
      "100 estrategias y 50 despliegues",
      "5.000 backtests al mes",
      "2.000 llamadas de IA al mes",
      "Biblioteca compartida del equipo",
      "Perfil público de equipo",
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
];

export function planById(id: string): Plan {
  return PLANS.find((plan) => plan.id === id) ?? PLANS[0];
}

export function isPaidPlan(id: string): id is "pro" | "team" {
  return id === "pro" || id === "team";
}

export function stripePriceId(
  plan: Exclude<PlanId, "free">,
  founder = false,
): string | null {
  const key = `STRIPE_PRICE_${plan.toUpperCase()}_${founder ? "FOUNDER" : "MONTHLY"}`;
  return process.env[key]?.trim() || null;
}

/** Beta gratuita: bloquea cobros aunque haya claves de Stripe. */
export function betaMode(): boolean {
  return /^(1|true|yes)$/i.test(process.env.ORYON_BETA_MODE?.trim() ?? "");
}

export function billingConfigured(): boolean {
  if (betaMode()) return false;
  return Boolean(
    process.env.STRIPE_SECRET_KEY?.trim() &&
      (stripePriceId("pro") || stripePriceId("team")),
  );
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
