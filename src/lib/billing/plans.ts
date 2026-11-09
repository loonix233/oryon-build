export type PlanId = "free" | "pro" | "team";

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
      "3 estrategias guardadas",
      "2 despliegues simultáneos",
      "30 backtests al mes",
      "5 carteras al mes",
      "20 llamadas de IA al mes",
      "Laboratorio y demo pública",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "Para operar varias estrategias con límites y ejecución real.",
    priceMonthly: 29,
    founderPriceMonthly: 19,
    limits: {
      strategies: 25,
      deployments: 10,
      backtestsPerMonth: 1_000,
      portfolioPerMonth: 100,
      aiCallsPerMonth: 500,
    },
    features: [
      "25 estrategias guardadas",
      "10 despliegues simultáneos",
      "1.000 backtests al mes",
      "100 carteras al mes",
      "500 llamadas de IA al mes",
      "Precio fundador bloqueado mientras sigas suscrito",
      "Soporte por correo",
    ],
    highlighted: true,
  },
  {
    id: "team",
    name: "Equipo",
    tagline: "Para mesas pequeñas que comparten método, límites y capital.",
    priceMonthly: 79,
    founderPriceMonthly: 59,
    limits: {
      strategies: 100,
      deployments: 50,
      backtestsPerMonth: 5_000,
      portfolioPerMonth: 500,
      aiCallsPerMonth: 2_000,
    },
    features: [
      "100 estrategias guardadas",
      "50 despliegues simultáneos",
      "5.000 backtests al mes",
      "500 carteras al mes",
      "2.000 llamadas de IA al mes",
      "Todo lo de Pro",
      "Soporte prioritario y perfil público de equipo",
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
